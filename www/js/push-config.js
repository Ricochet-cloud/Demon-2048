// 푸시 알림 설정 (비밀 키가 아니라서 저장소에 올려도 돼요)
// - vapidKey: Firebase 콘솔 > 프로젝트 설정 > 클라우드 메시징 > 웹 푸시 인증서 의 "키 쌍" 값
// - senderId: 같은 화면의 "발신자 ID" (firebase-config.js 에 messagingSenderId 가 이미 있으면 비워 둬도 돼요)
// vapidKey 가 비어 있으면 설정 화면에 알림 카드가 나오지 않아요
window.PUSH_CONFIG = {
  vapidKey: 'BHTaLN7n8AkSQ7hBBVyCMIrui_-muWRG8nHJNCr7LyCVMNuWRpAlQkX6Nkt_4tnTbCv0TcZA0P3kxlfAH-DLemc',
  senderId: '304426893820'
};
(() => {
  const cfg = window.FIREBASE_CONFIG;
  if (cfg && window.PUSH_CONFIG.senderId && !cfg.messagingSenderId) cfg.messagingSenderId = window.PUSH_CONFIG.senderId;
})();
