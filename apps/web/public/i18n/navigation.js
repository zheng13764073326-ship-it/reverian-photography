(() => {
  const menu=document.querySelector('[data-language-menu]');
  if(!menu)return;
  const choices=[...menu.querySelectorAll('a[data-language]')];
  function update(){
    const path=location.pathname.replace(/^\/(en|zh-hant)(?=\/|$)/,'')||'/';
    for(const choice of choices){
      const prefix={'en':'/en','zh-Hant':'/zh-hant','zh-Hans':''}[choice.dataset.language];
      choice.href=prefix+path+location.search+location.hash;
    }

  }
  menu.addEventListener('keydown',event=>{if(event.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus()}});
  menu.addEventListener('toggle',()=>{if(menu.open)update()});
  menu.addEventListener('click',event=>{
    const choice=event.target.closest('a[data-language]');
    if(!choice)return;
    update();
    try{localStorage.setItem('reverian.language',choice.dataset.language)}catch{}
  });
  for(const name of ['pageshow','hashchange','popstate','reverian:route'])window.addEventListener(name,update);
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))menu.open=false});
  update();
})();
