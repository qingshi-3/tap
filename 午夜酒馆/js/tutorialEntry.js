(function () {
  const MT = window.MT = window.MT || {};
  MT.syncTutorialEntry = function (app) {
    const enter = document.getElementById('btn-title-enter');
    if (!enter) return;
    // 跳过教学仍可回来领首次完成奖励，已领奖的旧档只保留重玩入口。
    const rewarded = !!app.meta.data.tutorialRewarded;
    const replay = document.getElementById('btn-title-tutorial');
    if (replay) replay.classList.toggle('hidden', !rewarded || !app.tutorial);

    let button = document.getElementById('btn-title-training');
    if (rewarded || !app.tutorial) {
      button?.remove();
      return;
    }
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.id = 'btn-title-training';
      button.innerHTML = `
        <svg viewBox="0 0 20 18" aria-hidden="true" shape-rendering="crispEdges">
          <path fill="#643338" d="M1 4h2V2h14v2h2v12H1z"/>
          <path fill="#ec934d" d="M2 5h16v3H2zM2 10h16v4H2z"/>
          <path fill="#ffd973" d="M3 2h14v2H3zM2 4h2v11H2zM16 4h2v11h-2zM1 7h18v2H1zM2 14h16v2H2z"/>
          <path fill="#23516d" d="M7 6h6v5h-2v2H9v-2H7z"/>
          <path fill="#94f8ff" d="M8 7h4v3h-1v2H9v-2H8z"/>
          <path fill="#fff6ce" d="M2 4h2v3H2zM4 2h6v1H4zM8 7h2v2H8z"/>
        </svg>
        <span class="training-label">新手教学</span>
        <span class="training-reward">+10 宝珠碎片</span>
        <span class="training-tip">新手推荐</span>`;
      enter.after(button);
    }
    button.onclick = () => app.startTutorialRun();
  };
})();
