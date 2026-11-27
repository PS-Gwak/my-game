// 형님이 손댈 만한 설정은 전부 여기 한 곳에 모았습니다.
window.GACHA_CONFIG = {
  // 배경음악 — 다른 후보로 바꾸려면 이 한 줄만 바꾸면 됩니다 (파일은 site/audio/ 에 넣기).
  BGM: 'audio/bgm-1-shenyang.mp3',
  BGM_VOLUME: 0.45,        // 평소 음악 크기 (0~1)
  BGM_VOLUME_TALK: 0.14,   // 나레이션이 나올 때 음악 크기
  // 인트로의 형님 사진 — 사진을 site/img/ 에 넣고 'img/파일이름.jpg' 로 적으면 빈 틀 대신 나옵니다.
  HOST_PHOTO: 'img/host.jpg',   // 11/27 형님 사진(위치 정보 등 사진 속 기록은 지우고 720px로 줄임)
  // 주소에 ?intro= 값이 없을 때의 나레이션 언어 ('vi' = 베트남어 소리 + 한국어 자막, 'ko' = 반대)
  DEFAULT_INTRO: 'vi',
  // 11/27 형님: 아무 이름이나 적어도 되게(true). 명단에 있는 이름만 받으려면 false.
  ANY_NAME: true,
  // 보너스 뽑기 방식 — 주소에 ?bonus= 값이 없을 때 쓰는 기본값.
  //   'scratch' = 복권 긁기 / 'shell' = 삿갓(논라) 야바위 / 'capsule' = 작은 노란 캡슐 기계
  DEFAULT_BONUS: 'scratch'
};
