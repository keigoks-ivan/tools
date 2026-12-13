// Each city has an arrival and a faster, independently harmonised final movement.
// Play the chapter's existing contrasting movement across the middle checkpoints.
export const CITY_THEMES = {
  // 末班車的兩下敲擊，在銅管和短弓之間傳遞。
  fourBells: {
    section:'motor',bpm:116,lead:'str',answer:'horn',pulse:[0,.75,2,2.75],drums:[.75,2,2.75],
    harmony:'Dm7 Bbmaj7 Fadd9 Cadd9 Gm7 Dm7 Bbmaj7 A7 Gm7 C7 Fmaj7 Bbmaj7 Em7 Dm7 Asus A7',
    theme:[[[69,.75],[69,.25],[65,1],[62,2],[65,1.5],[70,.5],[74,2]],
      [[72,.75],[72,.25],[69,1],[65,2],[67,2],[64,1],[60,1]],
      [[62,1],[67,1],[70,2],[69,2.5],[65,.5],[62,1]],
      [[65,.75],[65,.25],[70,1],[74,2],[76,2],[73,1],[69,1]]]
  },
  lastService: {
    section:'chorale',bpm:143,lead:'horn',answer:'str',pulse:[0,.75,1.5,2,3],drums:[0,1.5,3],
    harmony:'Bbmaj7 Cadd9 Dm7 Fadd9 Gm7 Bbmaj7 Cadd9 A7 Dm7 Gm7 C7 Fmaj7 Bbmaj7 Gm7 Asus A7',
    theme:[[[70,.5],[70,.5],[74,1],[77,2],[76,1.5],[74,.5],[72,2]],
      [[69,1],[74,2],[77,1],[81,2],[77,1],[72,1]],
      [[70,.5],[70,.5],[74,1],[79,2],[77,2],[74,2]],
      [[76,1.5],[74,.5],[72,2],[73,3],[69,1]]]
  },
  // 七人的回話。上行五度反覆呼應，最後一次由圓號接手。
  rainLine: {
    section:'flight',bpm:109,lead:'pno',answer:'horn',pulse:[0,1.5,3],drums:[1.5,3.25],
    harmony:'Em7 Cmaj7 Gadd9 Dadd9 Am7 Em7 Cmaj7 B7 Am7 D7 Gmaj7 Cmaj7 Am7 Em7 Bsus B7',
    theme:[[[64,1.5],[71,.5],[74,1],[71,1],[67,2],[64,1],[null,1]],
      [[67,1.5],[74,.5],[79,2],[78,2],[74,1],[69,1]],
      [[69,1.5],[76,.5],[72,2],[71,1],[67,1],[64,2]],
      [[64,1],[67,1],[71,2],[75,1.5],[71,.5],[66,2]]]
  },
  sevenVoices: {
    section:'flight',bpm:146,lead:'str',answer:'horn',pulse:[0,1,1.75,2.75,3.5],drums:[0,1,2.75],
    harmony:'Em7 Gadd9 Cmaj7 D7 Am7 Cmaj7 Bsus B7 Cmaj7 Gmaj7 Am7 Em7 Cmaj7 D7 Bsus B7',
    theme:[[[64,.5],[71,1],[74,.5],[76,2],[79,1.5],[74,.5],[71,2]],
      [[72,1],[76,1],[79,2],[81,2],[78,1],[74,1]],
      [[69,.5],[76,1],[79,.5],[81,2],[79,2],[76,1],[72,1]],
      [[71,1],[76,2],[78,1],[75,2.5],[71,.5],[66,1]]]
  },
  // 斑鳩與三號艇隔水應答，第二句落到低音域。
  lockGates: {
    section:'chorale',bpm:99,lead:'horn',answer:'str',pulse:[0,2,3.25],drums:[1,3],
    harmony:'Cm7 Abmaj7 Ebadd9 Bbadd9 Fm7 Ebmaj7 Abmaj7 G7 Abmaj7 Bb7 Cm7 Ebmaj7 Fm7 Abmaj7 Gsus G7',
    theme:[[[67,3],[63,1],[68,1],[67,1],[63,2]],
      [[63,2],[58,1],[55,1],[58,3],[62,1]],
      [[65,3],[60,1],[63,1],[67,1],[70,2]],
      [[72,2.5],[68,.5],[63,1],[62,2],[59,2]]]
  },
  thirdLaunch: {
    section:'motor',bpm:136,lead:'horn',answer:'str',pulse:[0,1,1.75,2.5],drums:[1,2.5,3.5],
    harmony:'Cm7 Abmaj7 Ebadd9 G7 Fm7 Abmaj7 Bbsus Bb7 Abmaj7 Fm7 Ebmaj7 G7 Cm7 Fm7 Gsus G7',
    theme:[[[67,1.5],[63,.5],[72,1],[75,1],[80,2],[75,2]],
      [[79,2],[75,.5],[74,.5],[70,1],[71,3],[67,1]],
      [[65,1.5],[60,.5],[68,1],[72,1],[75,2],[72,2]],
      [[70,1],[75,1],[77,2],[74,2],[70,1],[65,1]]]
  }
};

const motifs={kl:['fourBells','lastService'],taipei:['rainLine','sevenVoices'],tokyo:['lockGates','thirdLaunch']};
export function districtScores(build){
  const bank={};
  for(const [name,cue] of Object.entries(CITY_THEMES)){
    let score;
    bank[name]=()=>score??=build(cue);
  }
  return bank;
}

export function districtCue(stage,enc){
  const pair=motifs[stage.battlefield];
  if(!pair)return stage.score;
  if(enc.sec>=enc.N-2)return pair[1];
  return enc.sec<(enc.E.cp[0]??2)?pair[0]:stage.score;
}
