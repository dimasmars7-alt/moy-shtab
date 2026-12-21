(() => {
  'use strict';
  const queue=[];
  let active=false;
  function show(config){
    return new Promise(resolve=>{
      const dialog=document.createElement('dialog');
      dialog.className='shtab-dialog';
      const icon=document.createElement('span');icon.className='shtab-dialog__icon';icon.setAttribute('aria-hidden','true');icon.textContent=config.kind==='alert'?'i':'?';
      const title=document.createElement('h2');title.id='shtab-dialog-title';title.textContent=config.title;
      const message=document.createElement('p');message.textContent=config.message;
      const actions=document.createElement('div');actions.className='shtab-dialog__actions';
      let cancel=null;
      if(config.kind==='confirm'){
        cancel=document.createElement('button');cancel.type='button';cancel.className='shtab-dialog__cancel';cancel.textContent=config.cancelText;
        actions.append(cancel)
      }
      const accept=document.createElement('button');accept.type='button';accept.className='shtab-dialog__accept';accept.textContent=config.confirmText;
      actions.append(accept);dialog.setAttribute('aria-labelledby',title.id);dialog.append(icon,title,message,actions);
      let result=false,finished=false;
      const previous=document.activeElement;
      const finish=value=>{if(finished)return;finished=true;result=value;if(dialog.open)dialog.close();else complete()};
      const complete=()=>{dialog.remove();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});resolve(result)};
      accept.addEventListener('click',()=>finish(true));
      cancel?.addEventListener('click',()=>finish(false));
      dialog.addEventListener('cancel',event=>{event.preventDefault();finish(false)});
      dialog.addEventListener('click',event=>{if(event.target===dialog)finish(config.kind==='alert')});
      dialog.addEventListener('close',complete,{once:true});
      document.body.append(dialog);dialog.showModal();(cancel||accept).focus()
    })
  }
  function enqueue(config){
    return new Promise(resolve=>{queue.push({config,resolve});pump()})
  }
  function pump(){
    if(active||!queue.length)return;
    active=true;const item=queue.shift();
    show(item.config).then(item.resolve).finally(()=>{active=false;pump()})
  }
  window.shtabDialog={
    confirm(message,options={}){
      return enqueue({kind:'confirm',title:options.title||'Подтвердите действие',message:String(message),confirmText:options.confirmText||'Подтвердить',cancelText:options.cancelText||'Отмена'})
    },
    alert(message,options={}){
      return enqueue({kind:'alert',title:options.title||'Сообщение',message:String(message),confirmText:options.confirmText||'Понятно'})
    }
  };
})();