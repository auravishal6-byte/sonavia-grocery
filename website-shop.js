(() => {
  const $ = (s, r=document) => r.querySelector(s);
  const money = n => '₹' + Number(n || 0).toFixed(0);
  const read = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
  let cart = read('sonavia_cart', []);
  let address = read('sonavia_address', null);
  let profile = read('sonavia_profile', null);
  const save = () => localStorage.setItem('sonavia_cart', JSON.stringify(cart));
  const safe = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const products = [...document.querySelectorAll('.pack-card')].map((card, i) => ({
    id: 'pack-' + i, name: $('.pack-name', card)?.textContent.trim() || 'Grocery Pack',
    price: Number(($('.pack-price', card)?.textContent || '').replace(/[^0-9]/g,'')) || 0
  }));
  const nav = document.querySelector('.nav-container');
  nav.insertAdjacentHTML('beforeend', `
    <div class="shop-actions">
      <button class="shop-pill" id="sonaviaAccount">👤 <span id="sonaviaUserLabel">Sign in</span></button>
      <button class="shop-pill" id="sonaviaOrders">📦 My Orders</button>
      <button class="shop-pill cart-pill" id="sonaviaCart">🛒 Cart <b id="sonaviaCartCount">0</b></button>
    </div>
    <div class="shop-overlay" id="sonaviaOverlay" aria-hidden="true">
      <section class="shop-panel" role="dialog" aria-modal="true" aria-labelledby="shopTitle">
        <button class="shop-close" id="shopClose" aria-label="Close">×</button>
        <div id="shopPanelContent"></div>
      </section>
    </div>
    <div class="shop-toast" id="sonaviaToast" role="status"></div>
  `);
  const overlay = $('#sonaviaOverlay'), panel = $('#shopPanelContent');
  // Keep the modal at the document root so it is centered in the full viewport,
  // not constrained by the navigation header's layout or stacking context.
  document.body.appendChild(overlay);
  let toastTimer;
  function toast(msg) { const t=$('#sonaviaToast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),2600); }
  function open(content) { panel.innerHTML=content; overlay.classList.add('open'); overlay.setAttribute('aria-hidden','false'); document.body.classList.add('shop-lock'); }
  function close() { overlay.classList.remove('open'); overlay.setAttribute('aria-hidden','true'); document.body.classList.remove('shop-lock'); }
  function updateCount() {
    $('#sonaviaCartCount').textContent = cart.reduce((n,x)=>n+x.qty,0);
    $('#sonaviaUserLabel').textContent = profile?.phone ? 'Account' : 'Sign in';
  }
  function add(id) {
    const p=products.find(x=>x.id===id); if(!p) return;
    const item=cart.find(x=>x.id===id);
    if(item) item.qty++; else cart.push({...p,qty:1});
    save(); updateCount(); toast(p.name + ' added to cart');
  }
  function cartView() {
    const total=cart.reduce((n,x)=>n+x.price*x.qty,0);
    open(`<span class="shop-kicker">YOUR BASKET</span><h2 id="shopTitle">Shopping Cart 🛒</h2>
      ${cart.length ? cart.map(x=>`<div class="cart-row"><div><strong>${safe(x.name)}</strong><small>${money(x.price)} each</small></div><div class="qty-control"><button data-minus="${safe(x.id)}">−</button><b>${x.qty}</b><button data-plus="${safe(x.id)}">+</button></div><strong>${money(x.price*x.qty)}</strong></div>`).join('') : '<p class="shop-empty">Your cart is empty. Add a grocery pack to get started.</p>'}
      <div class="cart-total"><span>Subtotal</span><strong>${money(total)}</strong></div>
      <p class="shop-note">Delivery charges, if any, will be confirmed before order placement.</p>
      <button class="shop-primary" id="shopAddressBtn" ${cart.length?'':'disabled'}>Continue to delivery address</button>`);
    $('#shopAddressBtn')?.addEventListener('click', addressView);
    panel.querySelectorAll('[data-plus]').forEach(b=>b.onclick=()=>{const x=cart.find(i=>i.id===b.dataset.plus);if(x)x.qty++;save();cartView();updateCount();});
    panel.querySelectorAll('[data-minus]').forEach(b=>b.onclick=()=>{const x=cart.find(i=>i.id===b.dataset.minus);if(x){x.qty--;if(x.qty<=0)cart=cart.filter(i=>i.id!==x.id);}save();cartView();updateCount();});
  }
  function addressView() {
    open(`<span class="shop-kicker">DELIVERY DETAILS</span><h2 id="shopTitle">Where should we deliver? 📍</h2>
      ${address?'<div class="saved-address"><b>Saved address</b><p>'+safe(address.name)+' · '+safe(address.phone)+'</p><p>'+safe(address.line)+', '+safe(address.city)+' - '+safe(address.pin)+'</p></div>':''}
      <form id="shopAddressForm" class="shop-form">
        <label>Full name<input name="name" autocomplete="name" required value="${safe(address?.name||'')}"></label>
        <label>Mobile number<input name="phone" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" required value="${safe(address?.phone||profile?.phone||'')}" placeholder="10-digit mobile number"></label>
        <label>House / Street / Landmark<textarea name="line" required>${safe(address?.line||'')}</textarea></label>
        <div class="shop-two"><label>City / Area<input name="city" required value="${safe(address?.city||'Ormanjhi, Ranchi')}"></label><label>PIN code<input name="pin" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required value="${safe(address?.pin||'')}" placeholder="6-digit PIN"></label></div>
        <button class="shop-primary" type="submit">Save delivery address</button>
      </form><p class="shop-note">Address is saved only in this browser on this device for now.</p>`);
    $('#shopAddressForm').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));address=d;localStorage.setItem('sonavia_address',JSON.stringify(d));toast('Delivery address saved');checkoutView();};
  }
  function checkoutView() {
    const total=cart.reduce((n,x)=>n+x.price*x.qty,0);
    open(`<span class="shop-kicker">ORDER REVIEW</span><h2 id="shopTitle">Review your order</h2>
      <div class="saved-address"><b>Deliver to</b><p>${safe(address?.name)} · ${safe(address?.phone)}</p><p>${safe(address?.line)}, ${safe(address?.city)} - ${safe(address?.pin)}</p><button class="shop-text-btn" id="editAddress">Edit address</button></div>
      <div class="cart-total"><span>${cart.reduce((n,x)=>n+x.qty,0)} item(s) · Subtotal</span><strong>${money(total)}</strong></div>
      <p class="shop-note">Order placement and payment will be enabled after the store's order-management setup.</p>
      <button class="shop-primary" id="orderLater" disabled>Order checkout coming soon</button>`);
    $('#editAddress').onclick=addressView;
  }
  function loginView() {
    open(`<span class="shop-kicker">WELCOME TO SONAVIA</span><h2 id="shopTitle">Sign in with mobile</h2>
      <p class="shop-muted">Use your mobile number to access your grocery account.</p>
      <form id="shopLoginForm" class="shop-form"><label>Mobile number<input name="phone" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" required placeholder="Enter 10-digit mobile number" value="${safe(profile?.phone||'')}"></label><button class="shop-primary" type="submit">Continue</button></form>
      <div class="otp-placeholder"><b>OTP verification will be connected later</b><p>This preview does not send SMS or verify a phone number yet. Your account sign-in will activate after secure OTP setup.</p></div>`);
    $('#shopLoginForm').onsubmit=e=>{e.preventDefault();const phone=new FormData(e.currentTarget).get('phone');toast('OTP service will be enabled in the next setup phase');};
  }
  $('#sonaviaCart').onclick=cartView;
  $('#sonaviaOrders').onclick=()=>open('<span class="shop-kicker">ORDER HISTORY</span><h2 id="shopTitle">My Orders 📦</h2><div class="shop-empty"><div style="font-size:42px">🧾</div><b>No orders yet</b><p>Your placed orders will appear here after checkout and order management are connected.</p></div><p class="shop-note">This is an order-history preview. No real orders are being created yet.</p>');
  $('#sonaviaAccount').onclick=()=>profile?open(`<span class="shop-kicker">YOUR ACCOUNT</span><h2 id="shopTitle">My Account 👤</h2><p class="shop-muted">Mobile: +91 ${safe(profile.phone)}</p><button class="shop-primary" id="accountAddress">Manage saved address</button><button class="shop-secondary" id="accountLogout">Sign out on this device</button><p class="shop-note">Secure OTP login and order history will be connected later.</p>`):loginView();
  $('#shopClose').onclick=close;
  overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-add-pack]');
    if(b)add(b.dataset.addPack);
    if(e.target.id==='accountAddress')addressView();
    if(e.target.id==='accountLogout'){profile=null;localStorage.removeItem('sonavia_profile');updateCount();close();toast('Signed out on this device');}
  });
  document.querySelectorAll('.pack-card').forEach((card,i)=>{
    const action=document.createElement('button'); action.className='btn btn-primary full-width shop-add-btn'; action.type='button'; action.dataset.addPack='pack-'+i; action.textContent='Add to Cart  +';
    const old=card.querySelector('a.btn'); if(old)old.replaceWith(action); else card.append(action);
  });
  updateCount();
})();