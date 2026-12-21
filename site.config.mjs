// 사이트 전체 설정. 작품과 소개글은 노션에서 오므로 여기에 적지 않습니다.
export default {
  url: 'https://bbbbbold.com',
  name: 'BBBBB_old',
  altName: 'おび',
  alternateNames: ['おび', 'Obi', 'BBBBB_old'],
  jobTitle: '映像監督・アニメーション撮影・グラフィックデザイン',
  siteTitle: 'おび', // 브라우저 탭과 검색 결과에 나오는 사이트 제목
  description: 'Obi - Video, Graphic, Anime Compositing', // 검색 결과와 SNS 공유에 나오는 설명
  emails: ['obiworks81@gmail.com', 'bbbbb_old@signif.jp'],
  links: [
    ['Instagram', 'https://www.instagram.com/bbbbb_old/'],
    ['X', 'https://x.com/bbbbb_old'],
    ['Note', 'https://note.com/bbbbb_old'],
  ],
  // 노션 페이지 ID (비밀값 아님)
  notion: {
    homePage: '2ee00318828247308ed91fe71374d5ed',
    workDatabase: '9eb2291a52c74d54a46c53800dff7884',
  },
  // Work 메뉴의 분류와 순서. 노션의 Role 값에서 만듭니다.
  genres: ['Video', 'Graphic'],
  // 합치거나 이름을 바꿀 값: 노션의 Role → 사이트의 분류
  merge: { VIDEO: 'Video', Motion: 'Video', 'Graphic Design': 'Graphic' },
  // 분류로 쓰지 않을 값. 그 밖의 새 값은 메뉴 끝에 자동으로 추가됩니다.
  notInMenu: ['Anime Compositing', 'Director', 'Animator', 'Illustrator', 'Art Director', 'VTR', 'ALL'],
  shareImage: '/og.jpg', // 첫 페이지, Work, About 링크를 공유할 때 나오는 이미지 (public 폴더, 1200×630)
  homeCount: 8, // 첫 화면에 보여줄 작품 수
  maxVideoMB: 400, // 노션에 직접 올린 영상 중 이보다 큰 원본은 건너뜁니다 (그 이하는 웹용으로 줄여서 올립니다)
};
