// Inside createSession in the isolated review build only. A/B swap leaves
// positions, game clock, room geometry, active story and UI unchanged.
const rooms = ['modena-2019','vonder-common','osaka-sushi'];
const original = {...images};
const study = window.__artStudy = {
  game, surface, images, revision:0, filter:true, active:false, room:'', art:null,
  async toggle(enable = !study.active) {
    if (enable && !study.art) {
      const keys = ['nur','enrico','nurPortrait','enricoPortrait','storyPoses','mealNur','mealEnrico','mealYugo','mealFamily'];
      study.art = await loadAssets(Object.fromEntries(keys.map(k=>[k,'/study/'+k+'.png'])));
      for (const image of Object.values(study.art)) image.study = true;
    }
    study.active = enable;
    study.room = '';
    study.sync();
  },
  sync() {
    const id = game.location.id;
    if (id === study.room) return;
    study.room = id;
    const play = study.active && rooms.includes(id);
    for (const key of ['nur','enrico','nurPortrait','enricoPortrait','storyPoses','mealNur','mealEnrico','mealYugo','mealFamily']) {
      const show = key==='storyPoses' ? id===rooms[1] : key.startsWith('meal') ? id===rooms[2] : true;
      images[key] = play && show ? study.art[key] : original[key];
    }
    study.revision++;
  },
};
window.addEventListener('keydown', e => {
  if (e.altKey && e.code === 'KeyB' && !e.repeat) { e.preventDefault(); void study.toggle(); }
});
if (location.search.includes('study=1')) void study.toggle(true);
