// Launch priority: German/EU demand plus international traded-card sales (documented in docs/DATA_SOURCES.md).
// Existing game IDs remain stable so previously saved cards are not lost. Non-core catalogue entries remain accessible from old albums.
export const games=[
 {id:'pokemon',name:'Pokémon TCG',provider:'TCGdex',tier:'core'},
 {id:'magic',name:'Magic: The Gathering',provider:'Scryfall',tier:'core'},
 {id:'yugioh',name:'Yu-Gi-Oh!',provider:'Cardmarket / YGOPRODeck',tier:'core'},
 {id:'one-piece-card-game',name:'One Piece Card Game',provider:'Cardmarket',tier:'core'},
 {id:'disney-lorcana',name:'Disney Lorcana',provider:'Cardmarket',tier:'core'},
 {id:'riftbound',name:'Riftbound',provider:'Cardmarket',tier:'core'},
 {id:'flesh-and-blood',name:'Flesh and Blood',provider:'Cardmarket',tier:'core'},
 {id:'star-wars-unlimited',name:'Star Wars Unlimited',provider:'Cardmarket',tier:'core'},
 {id:'gundam-card-game',name:'Gundam Card Game',provider:'Cardmarket',tier:'expansion'},
 {id:'dragon-ball-super-fusion-world',name:'Dragon Ball Super Fusion World',provider:'Cardmarket',tier:'expansion'},
 {id:'digimon-card-game',name:'Digimon Card Game',provider:'Cardmarket',tier:'expansion'},
 {id:'union-arena',name:'Union Arena',provider:null,tier:'expansion'},
].map(g=>({...g,category:'TCG',live:!!g.provider}));
