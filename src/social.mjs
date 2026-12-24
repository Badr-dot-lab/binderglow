/** CardVestra persistent social endpoints. Call after parent auth and origin checks. */
const PREFIX='/api/community';
const BLOCKED=(a,b)=>`EXISTS(SELECT 1 FROM social_blocks bl WHERE (bl.blocker_id=${a} AND bl.blocked_id=${b}) OR (bl.blocker_id=${b} AND bl.blocked_id=${a}))`;
const sqlThread=`WITH message_peers AS (
  SELECT m.*,CASE WHEN m.sender_id=?1 THEN m.recipient_id ELSE m.sender_id END peer_id
  FROM social_messages m WHERE m.sender_id=?1 OR m.recipient_id=?1
), ranked AS (
  SELECT *,ROW_NUMBER() OVER(PARTITION BY peer_id ORDER BY created_at DESC,id DESC) rn,
    SUM(CASE WHEN recipient_id=?1 AND read_at IS NULL THEN 1 ELSE 0 END) OVER(PARTITION BY peer_id) unread_count
  FROM message_peers
) SELECT r.*,p.handle,s.handle sender_handle,t.handle recipient_handle FROM ranked r
JOIN users p ON p.id=r.peer_id JOIN users s ON s.id=r.sender_id JOIN users t ON t.id=r.recipient_id
WHERE r.rn=1 AND NOT ${BLOCKED('?1','p.id')} ORDER BY r.created_at DESC,r.id DESC LIMIT 100`;
function routeHandle(raw,text,fail){try{return text(decodeURIComponent(raw),30,true);}catch{fail(400,'Ungültiger Benutzername.');}}
const asMessage=r=>({id:r.id,from:r.sender_handle,to:r.recipient_handle,body:r.body,createdAt:r.created_at,readAt:r.read_at});
const asUser=r=>({id:r.id,handle:r.handle,visibility:r.visibility});
const publicFilter=(u='?1')=>`p.visibility='public' AND NOT ${BLOCKED(u,'p.id')}`;
const escapeLike=s=>`%${s.replace(/[\\%_]/g,'\\$&')}%`;

/** A blocked user must not be handed a targeted public or private profile. */
export async function isSocialBlocked(db,one,viewerId,targetId){if(!viewerId||viewerId===targetId)return false;return !!(await one(db,`SELECT 1 yes WHERE ${BLOCKED('?1','?2')}`,viewerId,targetId));}
/** Explicit private collection grant; revoked automatically when either party blocks. */
export async function hasProfileGrant(db,one,ownerId,viewerId){if(!viewerId||ownerId===viewerId)return false;return !!await one(db,`SELECT 1 yes FROM profile_grants g WHERE g.owner_id=?1 AND g.viewer_id=?2 AND NOT ${BLOCKED('?1','?2')}`,ownerId,viewerId);}

export async function socialRoute(req,env,ctx){
  const url=new URL(req.url),path=url.pathname,method=req.method;if(path!==PREFIX&&!path.startsWith(PREFIX+'/'))return null;
  const {db,u,json,fail,text,all,one,run,b,requireUser,uid,iso,throttle}=ctx;
  const me=u||'';const ip=req.headers.get('cf-connecting-ip')||'local';
  const gate=(key,max=60,window=60)=>throttle(db,'social:'+key+':'+(u||ip),max,window);
  const getTarget=async handle=>one(db,'SELECT id,handle,visibility FROM users WHERE handle=? COLLATE NOCASE',handle);
  const hasRelation=async target=>!!await one(db,`SELECT 1 yes WHERE EXISTS(SELECT 1 FROM social_follows WHERE (follower_id=?1 AND followee_id=?2) OR (follower_id=?2 AND followee_id=?1)) OR EXISTS(SELECT 1 FROM profile_grants WHERE (owner_id=?1 AND viewer_id=?2) OR (owner_id=?2 AND viewer_id=?1)) OR EXISTS(SELECT 1 FROM social_messages WHERE (sender_id=?1 AND recipient_id=?2) OR (sender_id=?2 AND recipient_id=?1)) OR (EXISTS(SELECT 1 FROM social_trade_links WHERE user_low=min(?1,?2) AND user_high=max(?1,?2)) OR EXISTS(SELECT 1 FROM offers o JOIN listings l ON l.id=o.listing_id WHERE o.status='accepted' AND ((o.requester_id=?1 AND l.seller_id=?2) OR (o.requester_id=?2 AND l.seller_id=?1)))) OR EXISTS(SELECT 1 FROM social_blocks WHERE blocker_id=?1 AND blocked_id=?2)`,me,target);
  const knownTarget=async handle=>{const target=await getTarget(handle);if(!target||target.id===me||!(target.visibility==='public'||await hasRelation(target.id)))fail(404,'Benutzer nicht verfügbar.');return target;};
  const allowedMessage=async target=>!!await one(db,`SELECT 1 yes WHERE NOT ${BLOCKED('?1','?2')} AND ((EXISTS(SELECT 1 FROM social_follows WHERE follower_id=?1 AND followee_id=?2) AND EXISTS(SELECT 1 FROM social_follows WHERE follower_id=?2 AND followee_id=?1)) OR (EXISTS(SELECT 1 FROM social_trade_links WHERE user_low=min(?1,?2) AND user_high=max(?1,?2)) OR EXISTS(SELECT 1 FROM offers o JOIN listings l ON l.id=o.listing_id WHERE o.status='accepted' AND ((o.requester_id=?1 AND l.seller_id=?2) OR (o.requester_id=?2 AND l.seller_id=?1)))))`,me,target);
  const assertUnblocked=async id=>{if(await isSocialBlocked(db,one,me,id))fail(404,'Benutzer nicht verfügbar.');};
  // Public views disclose only explicitly public profiles and active ownership counts.
  if(path===PREFIX+'/users'&&method==='GET'){
    await gate('directory',90);const q=text(url.searchParams.get('q')||'',80);const rows=await all(db,`SELECT p.id,p.handle,p.visibility,COALESCE((SELECT SUM(c.quantity) FROM collection c WHERE c.user_id=p.id AND c.archived=0 AND c.transferred=0),0) owned_count,EXISTS(SELECT 1 FROM social_follows f WHERE f.follower_id=?1 AND f.followee_id=p.id) following FROM users p WHERE ${publicFilter()} AND p.id!=?1 AND (p.handle LIKE ?2 ESCAPE '\\' OR p.id=?3) ORDER BY p.handle COLLATE NOCASE LIMIT 100`,me,escapeLike(q),q);
    return json({users:rows.map(r=>({...asUser(r),ownedCount:r.owned_count,isFollowing:!!r.following}))});
  }
  if(path===PREFIX+'/leaderboard'&&method==='GET'){
    await gate('leaderboard',60);const rows=await all(db,`SELECT p.id,p.handle,COALESCE((SELECT SUM(c.quantity) FROM collection c WHERE c.user_id=p.id AND c.archived=0 AND c.transferred=0),0) owned_count FROM users p WHERE ${publicFilter()} ORDER BY owned_count DESC,p.handle COLLATE NOCASE LIMIT 100`,me);
    let last=-1,rank=0;return json({users:rows.map((r,i)=>{if(r.owned_count!==last){last=r.owned_count;rank=i+1;}return{id:r.id,handle:r.handle,ownedCount:r.owned_count,rank};})});
  }
  if(path===PREFIX+'/feed'&&method==='GET'){
    await gate('feed',90);const following=url.searchParams.get('following')==='true'?1:0;const rows=await all(db,`SELECT e.id,e.type,e.created_at,a.handle actor_handle,t.handle target_handle,d.name card_name FROM social_events e JOIN users a ON a.id=e.actor_id LEFT JOIN users t ON t.id=e.target_id LEFT JOIN collection c ON c.id=e.item_id LEFT JOIN cards d ON d.id=c.card_id WHERE a.visibility='public' AND NOT ${BLOCKED('?1','a.id')} AND (e.target_id IS NULL OR (t.visibility='public' AND NOT ${BLOCKED('?1','t.id')})) AND (e.type!='collection_add' OR (c.user_id=e.actor_id AND c.archived=0 AND c.transferred=0)) AND (?2=0 OR EXISTS(SELECT 1 FROM social_follows f WHERE f.follower_id=?1 AND f.followee_id=e.actor_id)) ORDER BY e.created_at DESC,e.id DESC LIMIT 100`,me,following);
    return json({events:rows.map(r=>({id:r.id,type:r.type,handle:r.actor_handle,...(r.target_handle?{targetHandle:r.target_handle}:{}),...(r.card_name?{cardName:r.card_name}:{}),createdAt:r.created_at}))});
  }
  // Every remaining route is an authenticated social interaction.
  requireUser();
  if(path===PREFIX+'/connections'&&method==='GET'){
    await gate('connections',90);const [following,followers,blocked,grants,sharedWithMe]=await Promise.all([
      all(db,'SELECT p.id,p.handle,p.visibility FROM social_follows f JOIN users p ON p.id=f.followee_id WHERE f.follower_id=? ORDER BY f.created_at DESC LIMIT 200',u),
      all(db,'SELECT p.id,p.handle,p.visibility FROM social_follows f JOIN users p ON p.id=f.follower_id WHERE f.followee_id=? ORDER BY f.created_at DESC LIMIT 200',u),
      all(db,'SELECT p.id,p.handle FROM social_blocks bl JOIN users p ON p.id=bl.blocked_id WHERE bl.blocker_id=? ORDER BY bl.created_at DESC LIMIT 200',u),
      all(db,'SELECT p.id,p.handle,p.visibility FROM profile_grants g JOIN users p ON p.id=g.viewer_id WHERE g.owner_id=? ORDER BY g.created_at DESC LIMIT 200',u),
      all(db,'SELECT p.id,p.handle,p.visibility FROM profile_grants g JOIN users p ON p.id=g.owner_id WHERE g.viewer_id=? ORDER BY g.created_at DESC LIMIT 200',u)
    ]);return json({following:following.map(asUser),followers:followers.map(asUser),blocked,grants:grants.map(asUser),sharedWithMe:sharedWithMe.map(asUser)});
  }
  const rel=path.match(/^\/api\/community\/(follow|block|share)\/([^/]+)$/);if(rel&&(method==='POST'||method==='DELETE')){
    await gate('relationship',40);const [,kind,raw]=rel,handle=routeHandle(raw,text,fail);
    if(method==='DELETE'){
      const target=await getTarget(handle);if(!target||target.id===u)return json({ok:true});
      if(kind==='follow')await run(db,'DELETE FROM social_follows WHERE follower_id=? AND followee_id=?',u,target.id);
      if(kind==='block')await run(db,'DELETE FROM social_blocks WHERE blocker_id=? AND blocked_id=?',u,target.id);
      if(kind==='share')await db.batch([db.prepare('DELETE FROM profile_grants WHERE owner_id=? AND viewer_id=?').bind(u,target.id),db.prepare("DELETE FROM social_notifications WHERE user_id=? AND actor_id=? AND type='share'").bind(target.id,u)]);
      return json({ok:true});
    }
    const target=await knownTarget(handle);if(kind!=='block')await assertUnblocked(target.id);
    if(kind==='follow'){
      if(target.visibility!=='public')fail(404,'Benutzer nicht verfügbar.');
      await throttle(db,'social:follow-pair:'+u+':'+target.id,6,3600);
      try{await run(db,'INSERT OR IGNORE INTO social_follows(follower_id,followee_id,created_at) VALUES(?,?,?)',u,target.id,iso());}catch(e){if(/social follow unavailable/i.test(e?.message||''))fail(409,'Folgen ist nicht verfügbar.');throw e;}
    }else if(kind==='share'){
      await throttle(db,'social:share-pair:'+u+':'+target.id,6,3600);
      try{await run(db,'INSERT OR IGNORE INTO profile_grants(owner_id,viewer_id,created_at) VALUES(?,?,?)',u,target.id,iso());}catch(e){if(/social share unavailable/i.test(e?.message||''))fail(409,'Freigabe ist nicht verfügbar.');throw e;}
    }else await run(db,'INSERT OR IGNORE INTO social_blocks(blocker_id,blocked_id,created_at) VALUES(?,?,?)',u,target.id,iso());
    return json({ok:true});
  }
  if(path===PREFIX+'/threads'&&method==='GET'){
    await gate('threads',120);const rows=await all(db,sqlThread,u);return json({threads:rows.map(r=>({handle:r.handle,unreadCount:r.unread_count,lastMessage:asMessage(r)}))});
  }
  const msg=path.match(/^\/api\/community\/messages\/([^/]+)(\/read)?$/);
  if(msg){
    const [,raw,read]=msg,handle=routeHandle(raw,text,fail);const target=await knownTarget(handle);await assertUnblocked(target.id);
    if(!read&&method==='GET'){
      await gate('read-messages',120);const before=url.searchParams.get('before');let sql='SELECT m.*,s.handle sender_handle,t.handle recipient_handle FROM social_messages m JOIN users s ON s.id=m.sender_id JOIN users t ON t.id=m.recipient_id WHERE ((m.sender_id=?1 AND m.recipient_id=?2) OR (m.sender_id=?2 AND m.recipient_id=?1)) AND NOT '+BLOCKED('?1','?2');const params=[u,target.id];if(before){const stamp=text(before,30,true);if(!Number.isFinite(Date.parse(stamp)))fail(400,'Ungültiges Datum.');sql+=' AND m.created_at<?3';params.push(stamp);}sql+=' ORDER BY m.created_at DESC,m.id DESC LIMIT 100';const rows=await all(db,sql,...params);return json({messages:rows.reverse().map(asMessage),canSend:await allowedMessage(target.id)});
    }
    if(!read&&method==='POST'){
      await gate('message-write',30);await throttle(db,'social:message-pair:'+u+':'+target.id,12,60);if(!await allowedMessage(target.id))fail(403,'Nachrichten sind erst nach gegenseitigem Folgen oder erfolgreichem Handel möglich.');const v=await b(),body=text(v.body,2000,true),id=uid();try{await run(db,'INSERT INTO social_messages(id,sender_id,recipient_id,body,created_at) VALUES(?,?,?,?,?)',id,u,target.id,body,iso());}catch(e){if(/social message unavailable/i.test(e?.message||''))fail(409,'Nachricht nicht verfügbar.');throw e;}return json({id},201);
    }
    if(read&&method==='POST'){
      await gate('message-read-mark',120);const time=iso();await db.batch([db.prepare('UPDATE social_messages SET read_at=? WHERE recipient_id=? AND sender_id=? AND read_at IS NULL').bind(time,u,target.id),db.prepare("UPDATE social_notifications SET read_at=? WHERE user_id=? AND actor_id=? AND type='message' AND read_at IS NULL").bind(time,u,target.id)]);return json({ok:true});
    }
  }
  if(path===PREFIX+'/notifications'&&method==='GET'){
    await gate('notifications',120);const [rows,count]=await Promise.all([all(db,`SELECT n.id,n.type,n.created_at,n.read_at,p.handle FROM social_notifications n JOIN users p ON p.id=n.actor_id WHERE n.user_id=?1 AND NOT ${BLOCKED('?1','p.id')} ORDER BY n.created_at DESC,n.id DESC LIMIT 100`,u),one(db,`SELECT COUNT(*) n FROM social_notifications n WHERE n.user_id=?1 AND n.read_at IS NULL AND NOT ${BLOCKED('?1','n.actor_id')}`,u)]);return json({notifications:rows.map(r=>({id:r.id,type:r.type,handle:r.handle,createdAt:r.created_at,readAt:r.read_at})),unreadCount:count.n});
  }
  if(path===PREFIX+'/notifications/read'&&method==='POST'){
    await gate('notification-mark',120);const v=await b(),time=iso();if(v.all===true)await run(db,'UPDATE social_notifications SET read_at=? WHERE user_id=? AND read_at IS NULL',time,u);else{if(!Array.isArray(v.ids)||v.ids.length>80||v.ids.length===0)fail(400,'Benachrichtigung auswählen.');const ids=[...new Set(v.ids.map(x=>text(x,80,true)))];await run(db,`UPDATE social_notifications SET read_at=? WHERE user_id=? AND read_at IS NULL AND id IN (${ids.map(()=>'?').join(',')})`,time,u,...ids);}return json({ok:true});
  }
  if(path===PREFIX+'/reports'&&method==='POST'){
    await gate('report',6,3600);const v=await b(),target=await knownTarget(text(v.handle,30,true)),reason=text(v.reason,120,true),details=text(v.details,2000),id=uid();await run(db,"INSERT OR IGNORE INTO social_reports(id,reporter_id,subject_id,reason,details,status,created_at) VALUES(?,?,?,?,?,'pending',?)",id,u,target.id,reason,details,iso());const r=await one(db,"SELECT id,status FROM social_reports WHERE reporter_id=? AND subject_id=? AND status='pending'",u,target.id);return json({id:r.id,status:r.status},r.id===id?201:200);
  }
  if(path===PREFIX+'/reports'&&method==='GET'){
    await gate('reports',60);const rows=await all(db,'SELECT r.id,r.reason,r.details,r.status,r.created_at,p.handle FROM social_reports r JOIN users p ON p.id=r.subject_id WHERE r.reporter_id=? ORDER BY r.created_at DESC LIMIT 100',u);return json({reports:rows.map(r=>({id:r.id,handle:r.handle,reason:r.reason,details:r.details,status:r.status,createdAt:r.created_at}))});
  }
  fail(404,'Community-Funktion nicht gefunden.');
}
