// ─────────────────────────────────────────────
//  설정 파일 — 바꿀 일이 있으면 이 파일만 고치면 됩니다
// ─────────────────────────────────────────────
window.CONFIG = {
  plant: "사출 1공장",        // 화면 상단에 나오는 사업장 이름
  sheetId: "1i5lWkMB9Zgui1y76upZSe5ZXkGKu35ArKCPzgbuKG-U", // 수동 입력 구글 시트. 주소 뒤에 ?src=sheet 를 붙이면 이 시트를 읽습니다
  sheetPollSeconds: 5,        // 구글 시트를 몇 초마다 다시 읽을지
  sheetReplay: true,          // true = 시트에 적힌 마지막 날 기록을 아침부터 재생(시연용). 실제로 쓸 때는 false
  replaySeconds: 300,         // 하루 기록을 몇 초 동안 재생할지
  sampleFile: "sample-sheet.json", // 시트를 못 읽을 때 대신 재생할 샘플. 실제로 쓸 때는 "" 로 비우기
  holdTolerance: 0.05,        // 시트의 보압이 기준에서 이 비율을 넘게 벗어나면 이상으로 표시 (0.05 = 5%)
  dayStart: 8,                // 작업 시작 시각 (시)
  dataUrl: "",                // 비워 두면 시연용 가상 데이터. 실제 데이터(JSON) 주소를 넣으면 실데이터로 전환
  pollSeconds: 2,             // 실데이터를 몇 초마다 다시 읽을지
  speed: 5                    // 시연 배속 (1 = 실제 속도). 화면 위쪽 배속 단추나 주소 뒤 ?speed=20 으로도 바꿉니다
};
