// A tab left open past midnight, as phones do for days, still holds yesterday's puzzles. When such a page is looked at
// again, a game offers the new daily in a bar; it doesn't reload by itself, because yesterday's board may be half
// done. A page with no game on it (the catalog, the stats) has nothing to lose and just reloads.
//
// Loading the page is also what sends the "visit" event (track.js), so without this a return to an open tab goes
// uncounted.
(() => {
  const isGame = Boolean(document.currentScript.dataset.game);
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const opened = today();
  let done = false;

  function check() {
    if (done || document.visibilityState !== 'visible' || today() <= opened) return;
    done = true;
    if (!isGame) { location.reload(); return; }
    const bar = document.createElement('div'), text = document.createElement('span'), play = document.createElement('button');
    bar.className = 'newday';
    bar.setAttribute('role', 'status');
    text.textContent = 'A new daily is out.';
    play.className = 'btn primary';
    play.textContent = 'Play it';
    play.onclick = () => location.reload();
    bar.append(text, play);
    document.body.append(bar);
  }

  document.addEventListener('visibilitychange', check);
  addEventListener('focus', check);
  addEventListener('pageshow', check);
})();
