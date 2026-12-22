(() => {
  const form=document.getElementById("improvement-form");
  if(!form)return;
  const attachments=[];
  window.ideaAttachments=attachments;
  const style=document.createElement("style");
  style.textContent=".idea-photo-tools{display:grid;gap:8px}.idea-photo-strip{display:flex;flex-wrap:wrap;gap:8px}.idea-photo-thumb{position:relative;width:84px;height:68px;border:1px solid var(--border);border-radius:10px;overflow:hidden;background:var(--surface)}.idea-photo-thumb img{width:100%;height:100%;object-fit:cover}.idea-photo-thumb button{position:absolute;right:3px;top:3px;width:25px;height:25px;border:0;border-radius:50%;background:#10232fcf;color:white;font-size:17px}.idea-crop-backdrop{position:fixed;inset:0;z-index:2200;display:grid;place-items:center;padding:14px;background:#04131dc9;backdrop-filter:blur(7px)}.idea-crop{width:min(560px,100%);max-height:92dvh;overflow:auto;padding:20px;border:1px solid var(--border);border-radius:20px;background:var(--card);color:var(--fg);box-shadow:0 24px 80px #0008}.idea-crop h2{margin:0 0 6px}.idea-crop p{color:var(--muted);margin:0 0 14px}.idea-crop canvas{display:block;width:100%;aspect-ratio:3/2;touch-action:none;border-radius:12px;background:#07141b;cursor:grab}.idea-crop canvas:active{cursor:grabbing}.idea-crop label{display:grid;gap:6px;margin:12px 0;color:var(--muted)}.idea-crop input[type=range]{width:100%;accent-color:var(--accent)}.idea-crop-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:14px}.idea-photo-hint{font-size:12px;color:var(--muted)}.improvement-photo-list{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.improvement-photo-list img{width:min(180px,42vw);height:124px;object-fit:cover;border:1px solid var(--border);border-radius:10px;cursor:zoom-in}.idea-lightbox{position:fixed;inset:0;z-index:2300;display:grid;place-items:center;padding:18px;background:#02090ddf}.idea-lightbox img{max-width:min(1100px,96vw);max-height:88dvh;object-fit:contain;border-radius:12px}.idea-lightbox button{position:absolute;right:16px;top:16px}.idea-photo-tools .btn{justify-self:start}@media(max-width:520px){.idea-crop-backdrop{align-items:end;padding:8px}.idea-crop{padding:16px;border-radius:18px 18px 12px 12px}.idea-crop-actions .btn{flex:1}}";
  document.head.append(style);
  const submit=form.querySelector('button[type="submit"]');
  const tools=document.createElement("div");tools.className="idea-photo-tools wide";
  const pick=document.createElement("button");pick.type="button";pick.className="btn";pick.textContent="📷 Прикрепить фото";
  const hint=document.createElement("span");hint.className="idea-photo-hint";hint.textContent="До 3 изображений. Перед добавлением можно кадрировать.";
  const strip=document.createElement("div");strip.className="idea-photo-strip";
  const file=document.createElement("input");file.type="file";file.accept="image/*";file.multiple=true;file.hidden=true;file.setAttribute("aria-label","Выбрать фотографии");
  tools.append(pick,hint,strip,file);form.insertBefore(tools,submit);
  function paint(){strip.replaceChildren();attachments.forEach((src,index)=>{const box=document.createElement("span");box.className="idea-photo-thumb";const img=document.createElement("img");img.src=src;img.alt="Прикреплённое фото "+(index+1);const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Убрать фото "+(index+1));remove.onclick=()=>{attachments.splice(index,1);paint()};box.append(img,remove);strip.append(box)});pick.disabled=attachments.length>=3;pick.textContent=attachments.length>=3?"Прикреплено 3 фото":"📷 Прикрепить фото"}
  pick.addEventListener("click",()=>file.click());
  file.addEventListener("change",async()=>{const files=[...file.files].filter(x=>x.type.startsWith("image/")).slice(0,3-attachments.length);file.value="";for(const imageFile of files){try{const data=await cropImage(imageFile);if(data)attachments.push(data);paint()}catch{const status=document.getElementById("improvement-status");if(status)status.textContent="Не удалось открыть это изображение. Выбери файл JPG, PNG или WebP."}}});
  function cropImage(file){
    return new Promise((resolve,reject)=>{
      const url=URL.createObjectURL(file),img=new Image();img.onerror=()=>{URL.revokeObjectURL(url);reject(Error("image"))};
      img.onload=()=>{
        URL.revokeObjectURL(url);let zoom=1,ox=0,oy=0,drag=null;
        const backdrop=document.createElement("div");backdrop.className="idea-crop-backdrop";
        const panel=document.createElement("section");panel.className="idea-crop";panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-label","Кадрирование изображения");
        const title=document.createElement("h2");title.textContent="Кадрировать фото";
        const note=document.createElement("p");note.textContent="Перетащи изображение в рамке и настрой приближение.";
        const canvas=document.createElement("canvas");canvas.width=900;canvas.height=600;
        const slider=document.createElement("input");slider.type="range";slider.min="1";slider.max="3";slider.step="0.01";slider.value="1";slider.setAttribute("aria-label","Приближение фото");
        const label=document.createElement("label");label.textContent="Приближение";label.append(slider);
        const actions=document.createElement("div");actions.className="idea-crop-actions";
        const cancel=document.createElement("button");cancel.type="button";cancel.className="btn";cancel.textContent="Отмена";
        const apply=document.createElement("button");apply.type="button";apply.className="btn primary";apply.textContent="Обрезать и добавить";
        actions.append(cancel,apply);panel.append(title,note,canvas,label,actions);backdrop.append(panel);document.body.append(backdrop);
        const ctx=canvas.getContext("2d");const scaleBase=Math.max(canvas.width/img.naturalWidth,canvas.height/img.naturalHeight);
        function draw(){const scale=scaleBase*zoom,w=img.naturalWidth*scale,h=img.naturalHeight*scale;ox=Math.min(0,Math.max(canvas.width-w,ox));oy=Math.min(0,Math.max(canvas.height-h,oy));if(w<canvas.width)ox=(canvas.width-w)/2;if(h<canvas.height)oy=(canvas.height-h)/2;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,ox,oy,w,h)}
        draw();slider.oninput=()=>{const old=zoom;zoom=Number(slider.value);const ratio=zoom/old;ox=canvas.width/2-(canvas.width/2-ox)*ratio;oy=canvas.height/2-(canvas.height/2-oy)*ratio;draw()};
        canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,ox,oy};canvas.setPointerCapture(e.pointerId)};
        canvas.onpointermove=e=>{if(!drag)return;const rect=canvas.getBoundingClientRect();ox=drag.ox+(e.clientX-drag.x)*canvas.width/rect.width;oy=drag.oy+(e.clientY-drag.y)*canvas.height/rect.height;draw()};
        canvas.onpointerup=()=>drag=null;canvas.onpointercancel=()=>drag=null;
        function finish(value){backdrop.remove();resolve(value)}
        cancel.onclick=()=>finish(null);backdrop.addEventListener("click",e=>{if(e.target===backdrop)finish(null)});
        apply.onclick=()=>{const out=document.createElement("canvas");out.width=960;out.height=640;const o=out.getContext("2d");o.drawImage(img,-ox*(out.width/canvas.width),-oy*(out.height/canvas.height),img.naturalWidth*scaleBase*zoom*(out.width/canvas.width),img.naturalHeight*scaleBase*zoom*(out.height/canvas.height));finish(out.toDataURL("image/jpeg",.72))};
        cancel.focus();
      };img.src=url;
    });
  }
})();