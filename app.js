    const icons = {
      logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7zM17 11h.01"/></svg>',
      dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="5" rx="2"/><rect x="13" y="10" width="8" height="11" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/></svg>',
      orders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>',
      inventory: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5M12 13v8"/></svg>',
      customers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
      sales: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/><path d="M16 9h3v3"/></svg>',
      settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.7-1.4-2.4L7.3 15a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.7 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2Z" transform="translate(-1 -1) scale(1.08)"/></svg>',
      plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>',
      search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
      bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>',
      receipt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 3v18l4-2 4 2 4-2 4 2V3l-4 2-4-2-4 2-4-2Z"/><path d="M8 9h8M8 13h8"/></svg>',
      layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></svg>',
      check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 4 4L19 6"/></svg>',
      money: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
      edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
      trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg>',
      arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 17 17 7M7 7h10v10"/></svg>',
      cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/></svg>'
    };
    const seed = {
      orders: [
        {id:'PF-2024', customer:'Mia Santos', item:'A4 Color Copies · 120 pcs', due:dateOffset(0), status:'Printing', amount:1440, stockId:'a4', quantity:120},
        {id:'PF-2023', customer:'Alex Rivera', item:'Business Cards · 500 pcs', due:dateOffset(1), status:'Pending', amount:1850, stockId:'photo', quantity:40},
        {id:'PF-2022', customer:'The Daily Grind', item:'Menu Prints · 40 pcs', due:dateOffset(1), status:'Printing', amount:960, stockId:'a4', quantity:40},
        {id:'PF-2021', customer:'Noah Lim', item:'Photo Prints · 20 pcs', due:dateOffset(2), status:'Pending', amount:500, stockId:'glossy', quantity:20},
        {id:'PF-2020', customer:'Ella Cruz', item:'A3 Poster · 5 pcs', due:dateOffset(-1), status:'Completed', amount:750, stockId:'photo', quantity:5}
      ],
      inventory: [
        {id:'a4',name:'A4 Paper',category:'Paper',stock:740,capacity:1000,unit:'sheets'},
        {id:'bond',name:'Bond Paper',category:'Paper',stock:180,capacity:500,unit:'sheets'},
        {id:'ink',name:'Ink Cartridge',category:'Ink',stock:8,capacity:20,unit:'pcs'},
        {id:'photo',name:'Photo Paper',category:'Paper',stock:32,capacity:200,unit:'sheets'},
        {id:'vinyl',name:'Vinyl Sticker',category:'Material',stock:0,capacity:100,unit:'sheets'},
        {id:'glossy',name:'Glossy Paper',category:'Paper',stock:24,capacity:100,unit:'sheets'}
      ],
      customers: [
        {id:'c1',name:'Mia Santos',contact:'mia.santos@email.com',phone:'0917 555 0142',orders:12,last:'Today',status:'Active'},
        {id:'c2',name:'Alex Rivera',contact:'alex.r@email.com',phone:'0920 441 0198',orders:8,last:'Yesterday',status:'Active'},
        {id:'c3',name:'The Daily Grind',contact:'hello@dailygrind.ph',phone:'(02) 8555 0234',orders:24,last:'Nov 22, 2024',status:'Active'},
        {id:'c4',name:'Noah Lim',contact:'noah.lim@email.com',phone:'0918 230 8810',orders:3,last:'Nov 19, 2024',status:'Active'},
        {id:'c5',name:'Ella Cruz',contact:'ella.cruz@email.com',phone:'0917 885 2610',orders:5,last:'Oct 30, 2024',status:'Inactive'}
      ],
      sales: [
        {id:'s0',name:'Bulk Print Run',date:dateOffset(0),amount:6340,type:'Sale',order:'PF-2025'},
        {id:'s1',name:'A4 Color Copies',date:dateOffset(0),amount:1440,type:'Sale',order:'PF-2024'},
        {id:'s2',name:'Photo Prints',date:dateOffset(0),amount:680,type:'Sale',order:'PF-2019'},
        {id:'s3',name:'Misprint · A4 paper',date:dateOffset(0),amount:12,type:'Waste',order:'PF-2024'},
        {id:'s4',name:'Menu Prints',date:dateOffset(-1),amount:960,type:'Sale',order:'PF-2022'},
        {id:'s5',name:'Vinyl test sheet',date:dateOffset(-1),amount:1,type:'Waste',order:'—'},
        {id:'s6',name:'Poster Printing',date:dateOffset(-2),amount:1250,type:'Sale',order:'PF-2018'},
        {id:'s7',name:'Business Cards',date:dateOffset(-3),amount:1850,type:'Sale',order:'PF-2017'},
        {id:'s8',name:'A4 Black & White',date:dateOffset(-4),amount:420,type:'Sale',order:'PF-2016'},
        {id:'s9',name:'Photo Prints',date:dateOffset(-5),amount:720,type:'Sale',order:'PF-2015'},
        {id:'s10',name:'Flyers',date:dateOffset(-6),amount:980,type:'Sale',order:'PF-2014'}
      ],
      rates: [
        {name:'Black & White Printing',price:3},
        {name:'Color Printing',price:12},
        {name:'Photo Printing',price:25},
        {name:'Photocopy',price:2},
        {name:'Paper Cutting',price:5}
      ]
    };
    function dateKey(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
    function dateOffset(days) { const d=new Date(); d.setDate(d.getDate()+days); return dateKey(d); }
    let data;
    try { data=JSON.parse(localStorage.getItem('printflow-data'))||structuredClone(seed); } catch { data=structuredClone(seed); }
    function save() { localStorage.setItem('printflow-data',JSON.stringify(data)); }
    const navItems=[['dashboard','Dashboard'],['orders','Orders'],['inventory','Inventory'],['customers','Customers'],['sales','Sales & Reports'],['settings','Settings']];
    const navTarget={dashboard:'dashboardView',orders:'ordersView',inventory:'inventoryView',customers:'customersView',sales:'salesView',settings:'settingsView'};
    document.getElementById('brandIcon').innerHTML=icons.logo;
    document.getElementById('searchIcon').innerHTML=icons.search;
    document.getElementById('bellIcon').innerHTML=icons.bell;
    document.getElementById('navigation').innerHTML=navItems.map(([id,label])=>`<button data-page="${id}" onclick="navigate('${id}')">${icons[id]}<span>${label}</span></button>`).join('');
    let currentPage='dashboard', searchQuery='', salesFilter='week', toastTimer;
    let statusFilter='', customerFilter='', salesTypeFilter='';
    const sortState={orders:'due',inventory:'name',customers:'name',sales:'date'};
    function money(n) { return '₱'+Number(n||0).toLocaleString('en-PH',{minimumFractionDigits:0,maximumFractionDigits:2}); }
    function fmtDate(date) { return new Date(date+'T12:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric'}); }
    function esc(s) { return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
    function statusClass(s) { return String(s).toLowerCase().replaceAll(' ','-'); }
    function badge(s) { return `<span class="badge ${statusClass(s)}">${esc(s)}</span>`; }
    function setActivePage(page) {
      currentPage=page;
      document.querySelectorAll('.module-view').forEach(el=>el.classList.remove('active'));
      document.getElementById(navTarget[page]).classList.add('active');
      document.querySelectorAll('.nav button').forEach(el=>el.classList.toggle('active',el.dataset.page===page));
      document.getElementById('crumb').textContent=navItems.find(x=>x[0]===page)[1];
    }
    function navigate(page) {
      setActivePage(page); searchQuery='';
      if(page==='dashboard') renderDashboard();
      if(page==='orders') renderOrders();
      if(page==='inventory') renderInventory();
      if(page==='customers') renderCustomers();
      if(page==='sales') renderSales();
      if(page==='settings') renderSettings();
    }
    function inventoryStatus(item) {
      if(!item.stock) return 'Out of Stock';
      if(item.stock/item.capacity<=.25) return 'Low Stock';
      return 'In Stock';
    }
    function dailySales(date) { return data.sales.filter(s=>s.type==='Sale'&&s.date===date).reduce((sum,s)=>sum+Number(s.amount),0); }
    function weekStart(weeksBack=0) {
      const start=new Date(); start.setDate(start.getDate()-((start.getDay()+6)%7)-(7*weeksBack)); start.setHours(0,0,0,0);
      return start;
    }
    function weeklySales(weeksBack=0) {
      const start=weekStart(weeksBack);
      const end=weeksBack===0?new Date():weekStart(weeksBack-1);
      if(weeksBack===0)end.setDate(end.getDate()+1);
      return data.sales.filter(s=>s.type==='Sale'&&s.date>=dateKey(start)&&s.date<dateKey(end)).reduce((sum,s)=>sum+Number(s.amount),0);
    }
    function makeChart(weeksBack=0) {
      const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], monday=weekStart(weeksBack);
      const amounts=days.map((_,i)=>{const d=new Date(monday);d.setDate(monday.getDate()+i);return dailySales(dateKey(d));});
      const previous=days.map((_,i)=>{const d=new Date(monday);d.setDate(monday.getDate()+i-7);return dailySales(dateKey(d));});
      const max=Math.max(...amounts,...previous,1);
      return `<div class="chart">${days.map((day,i)=>{const h=amounts[i]?Math.max(3,Math.round(amounts[i]/max*85)):0;const prev=previous[i]?Math.max(3,Math.round(previous[i]/max*85)):0;return `<div class="bar-day"><div class="bars"><span class="bar" style="height:${h}px" title="Sales: ${money(amounts[i])}"></span><span class="bar alt" style="height:${prev}px" title="Previous week: ${money(previous[i])}"></span></div><div class="day-label">${day}</div></div>`;}).join('')}</div>`;
    }
    function inventoryRows(items) {
      return items.map(x=>{const pct=Math.min(100,Math.round(x.stock/x.capacity*100));const level=inventoryStatus(x);return `<tr><td><strong>${esc(x.name)}</strong></td><td>${esc(x.category)}</td><td class="stock-cell"><div class="stock-label"><span>${x.stock} ${esc(x.unit)}</span><span>${pct}%</span></div><div class="progress"><span class="${level==='Low Stock'?'mid':level==='Out of Stock'?'empty':''}" style="width:${pct}%"></span></div></td><td>${badge(level)}</td><td><div class="row-action"><button class="mini-btn" title="Edit product" onclick="openForm('product','${x.id}')">${icons.edit}</button><button class="mini-btn" title="Delete product" onclick="deleteRecord('inventory','${x.id}')">${icons.trash}</button></div></td></tr>`;}).join('');
    }
    function orderRows(orders, full=false) {
      return orders.map(o=>`<tr><td class="order-id">${esc(o.id)}</td><td><strong>${esc(o.customer)}</strong></td><td>${esc(o.item)}</td><td>${fmtDate(o.due)}</td><td>${badge(o.status)}</td>${full?`<td><div class="row-action"><button class="mini-btn" title="Update status" onclick="advanceOrder('${o.id}')">${icons.check}</button><button class="mini-btn" title="Edit order" onclick="openForm('order','${o.id}')">${icons.edit}</button><button class="mini-btn" title="Delete order" onclick="deleteRecord('orders','${o.id}')">${icons.trash}</button></div></td>`:''}</tr>`).join('');
    }
    function customerRows(customers) {
      return customers.map(c=>`<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(c.contact)}<br><span style="color:#a0a6b5">${esc(c.phone)}</span></td><td>${c.orders}</td><td>${esc(c.last)}</td><td>${badge(c.status)}</td><td><div class="row-action"><button class="mini-btn" title="Edit customer" onclick="openForm('customer','${c.id}')">${icons.edit}</button><button class="mini-btn" title="Delete customer" onclick="deleteRecord('customers','${c.id}')">${icons.trash}</button></div></td></tr>`).join('');
    }
    function activityRows(items) {
      return items.map(s=>`<div class="activity-item"><div class="activity-icon ${s.type==='Sale'?'sale':'waste'}">${s.type==='Sale'?icons.money:icons.layers}</div><div class="activity-copy"><strong>${esc(s.name)}</strong><span>${fmtDate(s.date)} · ${esc(s.order||'No order')}</span></div><div class="activity-value ${s.type==='Waste'?'negative':''}">${s.type==='Waste'?`− ${s.amount} units`:`${money(s.amount)}`}</div></div>`).join('')||'<div class="empty">No transactions recorded yet.</div>';
    }
    function sorted(records,key) {
      return [...records].sort((a,b)=>{
        const left=a[key]??'',right=b[key]??'';
        if(typeof left==='number'||typeof right==='number') return Number(left)-Number(right);
        return String(left).localeCompare(String(right),undefined,{numeric:true,sensitivity:'base'});
      });
    }
    function renderDashboard() {
      const totalOrders=data.orders.length+19, inProgress=data.orders.filter(o=>o.status==='Printing').length+6, completed=data.orders.filter(o=>o.status==='Completed').length+19;
      const low=data.inventory.filter(i=>inventoryStatus(i)!=='In Stock');
      const todayTotal=dailySales(dateOffset(0));
      document.getElementById('dashboardView').innerHTML=`
        <div class="welcome"><div><h1>Good morning, Jordan <span style="font-size:20px">☀️</span></h1><p>Here’s what’s happening with your print shop today.</p></div><div class="actions"><button class="btn" onclick="navigate('customers')">${icons.customers} Customer Page</button><button class="btn primary" onclick="openForm('order')">${icons.plus} Add New Order</button><button class="btn" onclick="openForm('product')">${icons.plus} Add Product</button></div></div>
        ${low.length?`<div class="notice">⚠ ${low.length} inventory item${low.length===1?' needs':'s need'} attention: ${low.map(i=>esc(i.name)).join(', ')}.</div>`:''}
        <div class="stats">
          ${statCard('Total Orders',totalOrders,'12 orders this month','orders','blue')}
          ${statCard('In Progress',inProgress,'Orders currently printing','layers','yellow')}
          ${statCard('Completed',completed,'Successfully fulfilled','check','green')}
          ${statCard('Sales Today',money(todayTotal),'Today’s recorded sales','money','purple')}
        </div>
        <div class="grid-main">
          <div class="stack">
            <section class="card"><div class="card-head"><div><h2 class="card-title">Active Print Queue</h2><div class="card-sub">Keep track of orders on the production floor</div></div><button class="text-link" onclick="navigate('orders')">View all orders&nbsp; →</button></div><div class="table-wrap"><table><thead><tr><th>Order number</th><th>Customer</th><th>Item</th><th>Due date</th><th>Status</th></tr></thead><tbody>${orderRows(data.orders.slice(0,4))||'<tr><td colspan="5" class="empty">No orders yet.</td></tr>'}</tbody></table></div></section>
            <section class="card"><div class="card-head"><div><h2 class="card-title">Consumables Inventory</h2><div class="card-sub">Monitor your printing materials and stock levels</div></div><button class="text-link" onclick="navigate('inventory')">View inventory&nbsp; →</button></div><div class="table-wrap"><table class="inventory-table"><thead><tr><th>Product</th><th>Category</th><th>Available stock</th><th>Status</th><th></th></tr></thead><tbody>${inventoryRows(data.inventory.slice(0,5))}</tbody></table></div></section>
            <section class="card"><div class="card-head"><div><h2 class="card-title">Customer Management</h2><div class="card-sub">Your most recently active customers</div></div><button class="text-link" onclick="navigate('customers')">View all&nbsp; →</button></div><div class="table-wrap"><table><thead><tr><th>Customer name</th><th>Contact information</th><th>Orders</th><th>Last activity</th><th>Status</th></tr></thead><tbody>${customerRows(data.customers.slice(0,3)).replace(/<td><div class="row-action">.*?<\/td>/g,'')}</tbody></table></div></section>
          </div>
          <div class="stack right-column">
            <section class="card"><div class="card-head"><div><h2 class="card-title">Pricing Matrix</h2><div class="card-sub">Standard service rates</div></div><button class="text-link" onclick="openForm('rates')">Edit rates</button></div><div class="pricing-list">${data.rates.map(r=>`<div class="price-row"><span>${esc(r.name)}</span><strong>${money(r.price)} <span style="color:#9aa1b1;font-weight:450">/ page</span></strong></div>`).join('')}</div></section>
            <section class="card chart-card"><div class="chart-head"><div><h2 class="card-title">${salesFilter==='lastWeek'?'Sales Last Week':'Sales This Week'}</h2><div class="chart-total">${money(weeklySales(salesFilter==='lastWeek'?1:0))}</div><div class="chart-change">Recorded sales for the selected week</div></div><select class="filter-select" aria-label="Chart range" onchange="salesFilter=this.value;renderDashboard()"><option value="week">This week</option><option value="lastWeek">Last week</option></select></div>${makeChart(salesFilter==='lastWeek'?1:0)}<div class="legend"><span><i></i> Sales</span><span><i class="yellow"></i> Previous week</span></div></section>
            <section class="card"><div class="card-head"><div><h2 class="card-title">Recent Sales &amp; Waste</h2><div class="card-sub">Latest transactions and material usage</div></div><button class="text-link" onclick="navigate('sales')">See all&nbsp; →</button></div><div class="activity-list">${activityRows(data.sales.slice(0,4))}</div></section>
          </div>
        </div>`;
      const select=document.querySelector('#dashboardView .filter-select'); if(select)select.value=salesFilter;
    }
    function statCard(label,value,note,icon,color) { return `<article class="stat-card"><div class="stat-head"><span>${label}</span><span class="stat-icon ${color}">${icons[icon]}</span></div><div class="stat-number">${value}</div><div class="stat-foot"><span class="up">●</span> &nbsp;${note}</div></article>`; }
    function moduleHeader(title,desc,button,action) { return `<div class="module-header"><div><h1>${title}</h1><p>${desc}</p></div>${button?`<button class="btn primary" onclick="${action}">${icons.plus} ${button}</button>`:''}</div>`; }
    function renderOrders() {
      const rows=sorted(data.orders.filter(o=>JSON.stringify(o).toLowerCase().includes(searchQuery.toLowerCase())&&(!statusFilter||o.status===statusFilter)),sortState.orders);
      document.getElementById('ordersView').innerHTML=`${moduleHeader('Orders','Manage print jobs, deadlines, and production status.','New order',"openForm('order')")}<section class="card module-card"><div class="module-toolbar"><input class="search" id="ordersSearch" placeholder="Search orders…" value="${esc(searchQuery)}" oninput="searchQuery=this.value;renderOrders()"><select class="filter-select" aria-label="Filter by status" onchange="filterOrders(this.value)"><option value="">All statuses</option><option>Pending</option><option>Printing</option><option>Completed</option></select><select class="filter-select" aria-label="Sort orders" onchange="sortState.orders=this.value;renderOrders()"><option value="due">Sort: due date</option><option value="customer">Sort: customer</option><option value="status">Sort: status</option></select><span style="margin-left:auto;color:#929bad;font-size:10px">${rows.length} orders</span></div><div class="table-wrap"><table><thead><tr><th>Order number</th><th>Customer</th><th>Item</th><th>Due date</th><th>Status</th><th>Actions</th></tr></thead><tbody>${orderRows(rows,true)||'<tr><td colspan="6" class="empty">No orders match your search.</td></tr>'}</tbody></table></div></section>`;
      const input=document.getElementById('ordersSearch'); if(input){input.focus();input.setSelectionRange(searchQuery.length,searchQuery.length);}
      const selects=document.querySelectorAll('#ordersView select');selects[0].value=statusFilter;selects[1].value=sortState.orders;
    }
    function filterOrders(status) { statusFilter=status; renderOrders(); }
    function renderInventory() {
      const rows=sorted(data.inventory.filter(i=>JSON.stringify(i).toLowerCase().includes(searchQuery.toLowerCase())),sortState.inventory);
      document.getElementById('inventoryView').innerHTML=`${moduleHeader('Inventory','Track materials, stock levels, and reorder needs.','Add product',"openForm('product')")}${data.inventory.some(i=>inventoryStatus(i)!=='In Stock')?`<div class="notice">⚠ Low stock alert: ${data.inventory.filter(i=>inventoryStatus(i)!=='In Stock').map(i=>`${esc(i.name)} (${inventoryStatus(i)})`).join(' · ')}</div>`:''}<section class="card module-card"><div class="module-toolbar"><input class="search" placeholder="Search products…" value="${esc(searchQuery)}" oninput="searchQuery=this.value;renderInventory()"><select class="filter-select" aria-label="Sort products" onchange="sortState.inventory=this.value;renderInventory()"><option value="name">Sort: name</option><option value="stock">Sort: stock</option><option value="category">Sort: category</option></select><span style="margin-left:auto;color:#929bad;font-size:10px">${rows.length} products</span></div><div class="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Available stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>${inventoryRows(rows)||'<tr><td colspan="5" class="empty">No products match your search.</td></tr>'}</tbody></table></div></section>`;
      document.querySelector('#inventoryView select').value=sortState.inventory;
    }
    function renderCustomers() {
      const rows=sorted(data.customers.filter(c=>JSON.stringify(c).toLowerCase().includes(searchQuery.toLowerCase())&&(!customerFilter||c.status===customerFilter)),sortState.customers);
      document.getElementById('customersView').innerHTML=`${moduleHeader('Customers','Build relationships and keep customer details up to date.','Add customer',"openForm('customer')")}<section class="card module-card"><div class="module-toolbar"><input class="search" placeholder="Search customers…" value="${esc(searchQuery)}" oninput="searchQuery=this.value;renderCustomers()"><select class="filter-select" aria-label="Filter customers" onchange="filterCustomers(this.value)"><option value="">All customers</option><option>Active</option><option>Inactive</option></select><select class="filter-select" aria-label="Sort customers" onchange="sortState.customers=this.value;renderCustomers()"><option value="name">Sort: name</option><option value="orders">Sort: orders</option><option value="last">Sort: activity</option></select><span style="margin-left:auto;color:#929bad;font-size:10px">${rows.length} customers</span></div><div class="table-wrap"><table><thead><tr><th>Customer name</th><th>Contact information</th><th>Total orders</th><th>Last activity</th><th>Status</th><th>Actions</th></tr></thead><tbody>${customerRows(rows)||'<tr><td colspan="6" class="empty">No customers match your search.</td></tr>'}</tbody></table></div></section>`;
      const selects=document.querySelectorAll('#customersView select');selects[0].value=customerFilter;selects[1].value=sortState.customers;
    }
    function filterCustomers(status) { customerFilter=status; renderCustomers(); }
    function renderSales() {
      const total=weeklySales(), rows=sorted(data.sales.filter(s=>JSON.stringify(s).toLowerCase().includes(searchQuery.toLowerCase())&&(!salesTypeFilter||s.type===salesTypeFilter)),sortState.sales);
      document.getElementById('salesView').innerHTML=`${moduleHeader('Sales & Reports','A clear picture of sales and materials used.','Log waste',"openForm('waste')")}<div class="stats" style="margin-bottom:17px">${statCard('Sales today',money(dailySales(dateOffset(0))),'Recorded sales today','money','green')}${statCard('Sales this week',money(total),'Last 7 days','sales','blue')}${statCard('Transactions',data.sales.filter(s=>s.type==='Sale').length,'Sales recorded','receipt','purple')}${statCard('Waste logged',data.sales.filter(s=>s.type==='Waste').length,'Material deductions','layers','yellow')}</div><div class="grid-main"><div class="stack"><section class="card module-card"><div class="card-head"><div><h2 class="card-title">Sales &amp; Usage Log</h2><div class="card-sub">Sales transactions and material usage records</div></div><button class="btn" onclick="openForm('waste')">${icons.plus} Log waste</button></div><div class="module-toolbar"><input class="search" placeholder="Search log…" value="${esc(searchQuery)}" oninput="searchQuery=this.value;renderSales()"><select class="filter-select" aria-label="Filter transactions" onchange="filterSales(this.value)"><option value="">All types</option><option>Sale</option><option>Waste</option></select><select class="filter-select" aria-label="Sort transactions" onchange="sortState.sales=this.value;renderSales()"><option value="date">Sort: date</option><option value="amount">Sort: amount</option><option value="name">Sort: description</option></select></div><div class="table-wrap"><table><thead><tr><th>Type</th><th>Description</th><th>Related order</th><th>Date &amp; time</th><th>Amount / quantity</th></tr></thead><tbody>${rows.map(s=>`<tr><td>${badge(s.type)}</td><td><strong>${esc(s.name)}</strong></td><td>${esc(s.order||'—')}</td><td>${fmtDate(s.date)} · ${s.date===dateOffset(0)?'Today':'10:24 AM'}</td><td class="${s.type==='Waste'?'':'order-id'}">${s.type==='Waste'?`− ${s.amount} units`:`+ ${money(s.amount)}`}</td></tr>`).join('')||'<tr><td colspan="5" class="empty">No records match your search.</td></tr>'}</tbody></table></div></section></div><div class="stack right-column"><section class="card chart-card"><div class="chart-head"><div><h2 class="card-title">Sales This Week</h2><div class="chart-total">${money(total)}</div><div class="chart-change">Recorded revenue · last 7 days</div></div></div>${makeChart()}<div class="legend"><span><i></i> Sales</span><span><i class="yellow"></i> Previous period</span></div></section><section class="card"><div class="card-head"><div><h2 class="card-title">Recent activity</h2><div class="card-sub">Latest sales and waste</div></div></div><div class="activity-list">${activityRows(data.sales.slice(0,5))}</div></section></div></div>`;
      const selects=document.querySelectorAll('#salesView .module-toolbar select');selects[0].value=salesTypeFilter;selects[1].value=sortState.sales;
    }
    function filterSales(type) { salesTypeFilter=type; renderSales(); }
    function renderSettings() {
      document.getElementById('settingsView').innerHTML=`${moduleHeader('Settings','Manage your store preferences and pricing.')}<div class="stack" style="max-width:750px"><section class="card"><div class="card-head"><div><h2 class="card-title">Business profile</h2><div class="card-sub">Your shop details shown across PrintFlow</div></div></div><div class="form-grid"><div class="field"><label>Business name</label><input value="PrintFlow Print Shop"></div><div class="field"><label>Currency</label><select><option>Philippine Peso (₱)</option></select></div><div class="field"><label>Owner</label><input value="Jordan Davis"></div><div class="field"><label>Timezone</label><select><option>Asia/Manila (GMT+8)</option></select></div></div></section><section class="card"><div class="card-head"><div><h2 class="card-title">Pricing matrix</h2><div class="card-sub">Set your standard rates per page or service</div></div><button class="btn" onclick="openForm('rates')">${icons.edit} Edit rates</button></div><div class="pricing-list">${data.rates.map(r=>`<div class="price-row"><span>${esc(r.name)}</span><strong>${money(r.price)} / page</strong></div>`).join('')}</div></section><section class="card"><h2 class="card-title">Data &amp; privacy</h2><p class="card-sub" style="font-size:11px">Your PrintFlow workspace is stored locally in this browser. Your records stay on this device.</p><button class="btn" onclick="exportData()">Download a backup</button></section></div>`;
    }
    function focusSearch() { if(currentPage==='orders'||currentPage==='inventory'||currentPage==='customers'||currentPage==='sales'){const el=document.querySelector(`#${navTarget[currentPage]} .search`);if(el)el.focus();}else showToast('Choose a section to search its records.'); }
    function showToast(message) { const el=document.getElementById('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600); }
    function closeModal() { document.getElementById('modalOverlay').classList.remove('open'); }
    const fieldsFor={
      order:[['customer','Customer name','text',''],['item','Print item / service','text',''],['due','Due date','date',dateOffset(1)],['amount','Order total (₱)','number',''],['stockId','Material to use','select',''],['quantity','Material quantity','number',''],['status','Status','select','Pending']],
      product:[['name','Product name','text',''],['category','Category','text',''],['stock','Available stock','number',''],['capacity','Stock capacity','number',''],['unit','Unit (sheets, pcs…)','text','sheets']],
      customer:[['name','Customer name','text',''],['contact','Email address','email',''],['phone','Phone number','tel',''],['orders','Total orders','number','0'],['status','Customer status','select','Active']],
      waste:[['name','Material / waste description','text',''],['amount','Quantity wasted','number',''],['stockId','Deduct from inventory','select','']]
    };
    function openForm(type,id) {
      const source=type==='product'?'inventory':type==='customer'?'customers':type==='order'?'orders':null;
      const existing=id&&source?data[source].find(x=>x.id===id):null;
      if(type==='rates') { document.getElementById('modal').innerHTML=`<div class="modal-head"><h2>Edit service rates</h2><button class="close-btn" onclick="closeModal()">×</button></div><form onsubmit="saveRates(event)">${data.rates.map((r,i)=>`<div class="field" style="margin:12px 0"><label>${esc(r.name)} price (₱)</label><input name="rate${i}" type="number" step="0.01" min="0" value="${r.price}" required></div>`).join('')}<div class="form-actions"><button type="button" class="btn" onclick="closeModal()">Cancel</button><button class="btn primary">Save rates</button></div></form>`;document.getElementById('modalOverlay').classList.add('open');return;}
      const title=existing?`Edit ${type}`:type==='waste'?'Log material waste':`Add ${type}`;
      const formFields=fieldsFor[type].map(([key,label,kind,defaultValue])=>{
        if(type==='order'&&key==='status'&&existing)return '';
        let value=existing?.[key]??defaultValue;
        if(type==='customer'&&key==='last'&&!existing)value='Today';
        if(kind==='select'){
          const options=key==='stockId'?data.inventory.map(i=>[i.id,`${i.name} (${i.stock} ${i.unit})`]):key==='status'?(type==='order'?['Pending','Printing','Completed']:['Active','Inactive']).map(x=>[x,x]):[];
          return `<div class="field"><label>${label}</label><select name="${key}" required>${options.map(([v,l])=>`<option value="${esc(v)}" ${String(value)===String(v)?'selected':''}>${esc(l)}</option>`).join('')}</select></div>`;
        }
        return `<div class="field"><label>${label}</label><input name="${key}" type="${kind}" ${kind==='number'?'min="0"':''} value="${esc(value)}" ${key==='customer'?'required':''} ${['name','item','due','amount','stock','capacity','quantity'].includes(key)?'required':''}></div>`;
      }).join('');
      document.getElementById('modal').innerHTML=`<div class="modal-head"><h2>${title.replace(/\b\w/g,x=>x.toUpperCase())}</h2><button class="close-btn" onclick="closeModal()">×</button></div><form onsubmit="submitForm(event,'${type}','${id||''}')"><div class="form-grid">${formFields}</div><div class="form-actions"><button type="button" class="btn" onclick="closeModal()">Cancel</button><button class="btn primary">${existing?'Save changes':type==='waste'?'Log waste':'Create '+type}</button></div></form>`;
      document.getElementById('modalOverlay').classList.add('open');
    }
    function submitForm(event,type,id) {
      event.preventDefault();const fd=new FormData(event.target), v=Object.fromEntries(fd.entries());
      if(type==='waste') {
        const material=data.inventory.find(i=>i.id===v.stockId), quantity=Number(v.amount);
        if(!material||quantity<=0||material.stock<quantity){showToast('Not enough stock to record this waste.');return;}
        material.stock-=quantity;data.sales.unshift({id:'s'+Date.now(),name:v.name,date:dateOffset(0),amount:quantity,type:'Waste',order:'—'});save();closeModal();refreshPage();showToast('Waste recorded and stock updated.');return;
      }
      const source=type==='product'?'inventory':type==='customer'?'customers':'orders';
      if(type==='order'){v.amount=Number(v.amount);v.quantity=Number(v.quantity);v.status=v.status||'Pending';v.id=id||`PF-${2025+data.orders.length}`;}
      if(type==='order'&&id)v.status=data.orders.find(x=>x.id===id).status;
      if(type==='product'){v.stock=Number(v.stock);v.capacity=Number(v.capacity);v.id=id||'p'+Date.now();if(v.capacity<=0){showToast('Stock capacity must be greater than zero.');return;}}
      if(type==='customer'){v.orders=Number(v.orders||0);v.id=id||'c'+Date.now();v.last=id?(data.customers.find(c=>c.id===id)?.last||'Today'):'Today';}
      if(type==='order'&&(!v.customer.trim()||!v.item.trim())){showToast('Add a customer and print item to continue.');return;}
      if(id){const index=data[source].findIndex(x=>x.id===id);data[source][index]={...data[source][index],...v};}
      else data[source].unshift(v);
      save();closeModal();refreshPage();showToast(id?'Changes saved.':`${type[0].toUpperCase()+type.slice(1)} added.`);
    }
    function saveRates(event) { event.preventDefault();const fd=new FormData(event.target);data.rates=data.rates.map((r,i)=>({...r,price:Number(fd.get('rate'+i))}));save();closeModal();refreshPage();showToast('Service rates updated.'); }
    function refreshPage() { renderDashboard();if(currentPage!=='dashboard')navigate(currentPage); }
    function advanceOrder(id) {
      const order=data.orders.find(o=>o.id===id);if(!order)return;
      if(order.status==='Pending'){order.status='Printing';showToast(`${id} is now printing.`);}
      else if(order.status==='Printing'){
        const material=data.inventory.find(i=>i.id===order.stockId);
        if(material&&material.stock<order.quantity){showToast(`Not enough ${material.name} to complete this order.`);return;}
        if(material)material.stock-=order.quantity;
        order.status='Completed';
        data.sales.unshift({id:'s'+Date.now(),name:order.item,date:dateOffset(0),amount:order.amount,type:'Sale',order:order.id});
        showToast('Order completed; stock and sales updated.');
      } else {showToast('This order is already completed.');return;}
      save();refreshPage();
    }
    function deleteRecord(collection,id) {
      if(!confirm('Delete this record? This cannot be undone.'))return;
      data[collection]=data[collection].filter(x=>x.id!==id);save();refreshPage();showToast('Record deleted.');
    }
    function exportData() {
      const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='printflow-backup.json';a.click();URL.revokeObjectURL(url);showToast('Your backup has been downloaded.');
    }
    renderDashboard();
    navigate('dashboard');
