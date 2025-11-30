/************** CONFIG & CONSTANTS **************/
const GOOGLE_API_KEY = ""; // optional

// Car Data
const CAR_DATA = [
  {id:1, name:"Aurora X1", make:"Hyundai", model:"Aurora X1", year:2022, color:"Pearl White", mileage:18, fuel:"Petrol", transmission:"Automatic", seats:5, pricePerDay:35, image:"https://images.unsplash.com/photo-1542362567-b07e54358753?q=80&w=1200&auto=format&fit=crop", rating:4.5, description:"Comfortable city sedan with good mileage."},
  {id:2, name:"Atlas SUV", make:"Toyota", model:"Atlas", year:2021, color:"Deep Blue", mileage:14, fuel:"Diesel", transmission:"Automatic", seats:7, pricePerDay:60, image:"https://images.unsplash.com/photo-1511919884226-fd3cad34687c?q=80&w=1200&auto=format&fit=crop", rating:4.7, description:"Spacious SUV for family trips and highways."},
  {id:3, name:"Comet EV", make:"Tesla", model:"Comet", year:2024, color:"Silver", mileage:0, fuel:"Electric", transmission:"Automatic", seats:5, pricePerDay:95, image:"https://images.unsplash.com/photo-1519643381401-22c77e60520e?q=80&w=1200&auto=format&fit=crop", rating:4.9, description:"Silent, fast and efficient electric vehicle."},
  {id:4, name:"Breeze Hatch", make:"Honda", model:"Breeze", year:2019, color:"Red", mileage:20, fuel:"Petrol", transmission:"Manual", seats:5, pricePerDay:28, image:"https://images.unsplash.com/photo-1502877338535-766e1452684a?q=80&w=1200&auto=format&fit=crop", rating:4.2, description:"Small hatchback ideal for city parking."},
  {id:5, name:"Cruiser 300", make:"Ford", model:"Cruiser 300", year:2020, color:"Black", mileage:12, fuel:"Diesel", transmission:"Automatic", seats:5, pricePerDay:50, image:"https://images.unsplash.com/photo-1549921296-3a1d1f6a9f82?q=80&w=1200&auto=format&fit=crop", rating:4.4, description:"Reliable mid-size sedan for comfortable rides."},
  {id:6, name:"Nomad Van", make:"Mercedes", model:"Nomad", year:2018, color:"Grey", mileage:10, fuel:"Diesel", transmission:"Automatic", seats:9, pricePerDay:110, image:"https://images.unsplash.com/photo-1503376780353-7e6692767b70?q=80&w=1200&auto=format&fit=crop", rating:4.6, description:"Large van for groups and cargo."},
  {id:7, name:"Sprint Coupe", make:"BMW", model:"Sprint", year:2023, color:"Yellow", mileage:9, fuel:"Petrol", transmission:"Automatic", seats:4, pricePerDay:120, image:"https://images.unsplash.com/photo-1549924231-f129b911e442?q=80&w=1200&auto=format&fit=crop", rating:4.8, description:"Sporty coupe — fun for short drives."},
  {id:8, name:"EcoRide", make:"Kia", model:"EcoRide", year:2022, color:"Green", mileage:23, fuel:"Hybrid", transmission:"Automatic", seats:5, pricePerDay:40, image:"https://images.unsplash.com/photo-1483729558449-99ef09a8c325?q=80&w=1200&auto=format&fit=crop", rating:4.1, description:"Hybrid car with excellent fuel economy."},
  {id:9, name:"Urban X", make:"Renault", model:"Urban X", year:2020, color:"Orange", mileage:16, fuel:"Petrol", transmission:"Manual", seats:5, pricePerDay:32, image:"https://images.unsplash.com/photo-1523986371872-9d3ba2e2f642?q=80&w=1200&auto=format&fit=crop", rating:4.0, description:"Compact and nimble for city driving."},
  {id:10, name:"Grand Voyager", make:"Volvo", model:"Voyager", year:2021, color:"Champagne", mileage:11, fuel:"Diesel", transmission:"Automatic", seats:7, pricePerDay:85, image:"https://images.unsplash.com/photo-1605296867304-46d5465a13f1?q=80&w=1200&auto=format&fit=crop", rating:4.6, description:"Premium and safe — great for long tours."}
];

function imgOrPlaceholder(url){
  return url || "https://via.placeholder.com/400x240?text=Car";
}

/************** SQLite INIT **************/
let SQL = null;
let db = null;
const DB_KEY = "ai_car_rental_db";

async function initSqlite(){
  SQL = await initSqlJs({ locateFile: file => "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/" + file });

  const saved = localStorage.getItem(DB_KEY);
  if(saved){
    try{
      const u8 = Uint8Array.from(atob(saved), c => c.charCodeAt(0));
      db = new SQL.Database(u8);
    }catch(e){ db = new SQL.Database(); }
  }else db = new SQL.Database();

  ensureSchema();
}

function persistDb(){
  const binary = db.export();
  const b64 = btoa(String.fromCharCode.apply(null, binary));
  localStorage.setItem(DB_KEY, b64);
}

function ensureSchema(){
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE, password TEXT, display_name TEXT);
    CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, sender TEXT, text TEXT, ts INTEGER);
    CREATE TABLE IF NOT EXISTS favorites (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, car_id INTEGER);
    CREATE TABLE IF NOT EXISTS recently_viewed (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, car_id INTEGER, ts INTEGER);
    CREATE TABLE IF NOT EXISTS bookings (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, car_id INTEGER, pickup TEXT, dropoff TEXT, location TEXT, addons TEXT, ts INTEGER);
  `);
  persistDb();
}

/************** STATE **************/
let state = {
  user: null,
  filters: { priceMax:null, type:null, fuel:null, transmission:null },
  sortBy: "popular",
  favorites: [],
  recentViewed: []
};

/************** HELPERS **************/
function runQuery(q, params=[]){
  const stmt = db.prepare(q);
  const rows = [];
  stmt.bind(params);
  while(stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function execSqlNonQuery(sql, params=[]){
  db.run(sql, params);
  persistDb();
}

/************** UI RENDERING **************/
const carsGrid = document.getElementById("carsGrid");
const countShown = document.getElementById("countShown");
const priceRange = document.getElementById("priceRange");
const priceRangeLabel = document.getElementById("priceRangeLabel");
const carTypeChips = document.getElementById("carTypeChips");
const fuelChips = document.getElementById("fuelChips");
const txChips = document.getElementById("txChips");
const sortByEl = document.getElementById("sortBy");
const recentList = document.getElementById("recentList");
const favList = document.getElementById("favList");
const userArea = document.getElementById("userArea");

/************** INIT UI **************/
function initUI(){
  const types = Array.from(new Set(CAR_DATA.map(c => (c.seats>=7? 'Van/SUV' : c.seats<=4 ? 'Compact' : 'Sedan'))));
  const fuels = Array.from(new Set(CAR_DATA.map(c => c.fuel)));
  const txs = Array.from(new Set(CAR_DATA.map(c => c.transmission)));

  types.forEach(t => {
    let el = document.createElement("button");
    el.className = "chip"; el.innerText=t;
    el.onclick = () => toggleFilter("type", t, el);
    carTypeChips.appendChild(el);
  });

  fuels.forEach(t => {
    let el = document.createElement("button");
    el.className = "chip"; el.innerText=t;
    el.onclick = () => toggleFilter("fuel", t, el);
    fuelChips.appendChild(el);
  });

  txs.forEach(t => {
    let el = document.createElement("button");
    el.className = "chip"; el.innerText=t;
    el.onclick = () => toggleFilter("transmission", t, el);
    txChips.appendChild(el);
  });

  priceRange.value = 150;
  priceRange.addEventListener("input", () => {
    priceRangeLabel.innerText = priceRange.value === "0" ? "Any" : "$0 - $" + priceRange.value;
    state.filters.priceMax = Number(priceRange.value) || null;
    renderCars();
  });

  sortByEl.addEventListener("change", () => { 
    state.sortBy = sortByEl.value;
    renderCars();
  });

  document.getElementById("btnSearch").onclick = renderCars;
  document.getElementById("btnReset").onclick = resetFilters;
  document.getElementById("openFullChat").onclick = openChatDrawer;

  document.getElementById("chatWidget").onclick = toggleChatDrawer;
  document.getElementById("sendChat").onclick = sendChatFromInput;
  document.getElementById("chatInput").addEventListener("keydown", e => { if(e.key==="Enter") sendChatFromInput(); });

  document.getElementById("cancelBooking").onclick = closeModal;
  document.getElementById("confirmBooking").onclick = confirmBooking;

  renderCars();
  refreshUserArea();
  loadRecentAndFavs();
  renderRecentAndFavs();
}

/************** FILTER LOGIC **************/
function toggleFilter(key, val, el){
  if(state.filters[key] === val){
    state.filters[key] = null;
    el.classList.remove("active");
  }else{
    state.filters[key] = val;
    Array.from(el.parentNode.children).forEach(c => c.classList.remove("active"));
    el.classList.add("active");
  }
  renderCars();
}

function resetFilters(){
  state.filters = { priceMax:null, type:null, fuel:null, transmission:null };
  priceRange.value = 150;
  priceRangeLabel.innerText = "Any";
  Array.from(document.querySelectorAll(".chip")).forEach(c => c.classList.remove("active"));
  renderCars();
}

/************** RENDER CARS **************/
function renderCars(){
  let qtxt = document.getElementById("searchLocation").value.trim().toLowerCase();
  let list = CAR_DATA.slice();

  if(state.filters.priceMax)
    list = list.filter(c => c.pricePerDay <= state.filters.priceMax);

  if(state.filters.type)
    list = list.filter(c=>{
      const cat = c.seats>=7 ? "Van/SUV" : c.seats<=4 ? "Compact" : "Sedan";
      return cat === state.filters.type;
    });

  if(state.filters.fuel)
    list = list.filter(c => c.fuel === state.filters.fuel);

  if(state.filters.transmission)
    list = list.filter(c => c.transmission === state.filters.transmission);

  if(qtxt)
    list = list.filter(c =>
      (c.make + " " + c.model + " " + c.description + " " + c.color).toLowerCase().includes(qtxt)
    );

  if(state.sortBy==="price_asc") list.sort((a,b)=>a.pricePerDay-b.pricePerDay);
  else if(state.sortBy==="price_desc") list.sort((a,b)=>b.pricePerDay-a.pricePerDay);
  else if(state.sortBy==="mileage_asc") list.sort((a,b)=>a.mileage-b.mileage);
  else list.sort((a,b)=>b.rating - a.rating);

  carsGrid.innerHTML = "";
  countShown.innerText = list.length;

  list.forEach(car=>{
    const card = document.createElement("div");
    card.className="card";
    card.innerHTML = `
      <div class="img"><img src="${imgOrPlaceholder(car.image)}"></div>
      <div class="meta">
        <div>
          <div class="title">${car.name}</div>
          <div class="mini muted">${car.make} · ${car.year}</div>
        </div>
        <div class="price">$${car.pricePerDay}/day</div>
      </div>
      <div class="specs">
        <div>${car.seats} seats</div>
        <div>${car.fuel}</div>
        <div>${car.transmission}</div>
        <div>${car.mileage} km/l</div>
      </div>
      <div class="mini muted">${car.description}</div>
    `;

    const actions = document.createElement("div");
    actions.className="actions";

    const btnFav = document.createElement("button");
    btnFav.className="btn";
    btnFav.innerHTML = isFav(car.id) ? '❤️ Favorited' : '♡ Favorite';
    btnFav.onclick = ()=>{ toggleFav(car.id); btnFav.innerHTML=isFav(car.id)?'❤️ Favorited':'♡ Favorite'; renderRecentAndFavs(); };

    const btnView = document.createElement("button");
    btnView.className="btn ghost"; btnView.innerText="View";
    btnView.onclick = ()=>{ openCarDetails(car); addRecent(car.id); };

    const btnRent = document.createElement("button");
    btnRent.className="btn primary"; btnRent.innerText="Rent Now";
    btnRent.onclick = ()=>{ openBookingModal(car); addRecent(car.id); };

    actions.append(btnFav, btnView, btnRent);
    card.appendChild(actions);
    carsGrid.appendChild(card);
  });
}

/************** RECENT + FAVORITES **************/
function loadRecentAndFavs(){
  if(state.user){
    state.favorites = runQuery("SELECT car_id FROM favorites WHERE user_id=?", [state.user.id]).map(r=>r.car_id);
    state.recentViewed = runQuery("SELECT car_id FROM recently_viewed WHERE user_id=? ORDER BY ts DESC LIMIT 10", [state.user.id]).map(r=>r.car_id);
  }else{
    state.favorites = JSON.parse(localStorage.getItem("anon_favs")||"[]");
    state.recentViewed = JSON.parse(localStorage.getItem("anon_recent")||"[]");
  }
}

function renderRecentAndFavs(){
  recentList.innerHTML = state.recentViewed.length===0 ?
    "— none yet —" :
    state.recentViewed.map(id=>{
      let c = CAR_DATA.find(x=>x.id===id);
      return `<div><strong>${c.name}</strong> · <span class="mini muted">${c.make}</span></div>`;
    }).join("");

  favList.innerHTML = state.favorites.length===0 ?
    "— none yet —" :
    state.favorites.map(id=>{
      let c = CAR_DATA.find(x=>x.id===id);
      return `<div><strong>${c.name}</strong> · <span class="mini muted">$${c.pricePerDay}/day</span></div>`;
    }).join("");
}

function addRecent(carId){
  const ts = Date.now();
  if(state.user){
    execSqlNonQuery("INSERT INTO recently_viewed (user_id, car_id, ts) VALUES (?, ?, ?)", [state.user.id, carId, ts]);
  }else{
    let arr = JSON.parse(localStorage.getItem("anon_recent")||"[]");
    arr = arr.filter(x=>x!==carId);
    arr.unshift(carId);
    if(arr.length>20) arr=arr.slice(0,20);
    localStorage.setItem("anon_recent", JSON.stringify(arr));
    state.recentViewed = arr;
  }
  renderRecentAndFavs();
}

function toggleFav(carId){
  if(isFav(carId)){
    if(state.user){
      execSqlNonQuery("DELETE FROM favorites WHERE user_id=? AND car_id=?", [state.user.id, carId]);
    }else{
      let arr = JSON.parse(localStorage.getItem("anon_favs")||"[]");
      arr = arr.filter(x=>x!==carId);
      localStorage.setItem("anon_favs", JSON.stringify(arr));
      state.favorites = arr;
    }
  } else {
    if(state.user){
      execSqlNonQuery("INSERT INTO favorites (user_id, car_id) VALUES (?, ?)", [state.user.id, carId]);
    }else{
      let arr = JSON.parse(localStorage.getItem("anon_favs")||"[]");
      arr.unshift(carId);
      localStorage.setItem("anon_favs", JSON.stringify(arr));
      state.favorites = arr;
    }
  }
  renderRecentAndFavs();
}

function isFav(carId){
  return state.favorites.includes(carId);
}

/************** CAR DETAILS + BOOKING **************/
function openCarDetails(car){
  alert(`${car.name}\n${car.make} ${car.model}\n\n${car.description}`);
}

let currentBookingCar = null;

function openBookingModal(car){
  currentBookingCar = car;
  document.getElementById("modalTitle").innerText = "Book " + car.name;

  document.getElementById("modalCarSummary").innerHTML = `
    <img src="${imgOrPlaceholder(car.image)}" style="width:110px;height:70px;object-fit:cover;border-radius:8px">
    <div style="flex:1">
      <div style="font-weight:800">${car.name}</div>
      <div class="mini muted">${car.make} · ${car.seats} seats</div>
      <div class="mini" style="margin-top:6px">Rate: $${car.pricePerDay}/day</div>
    </div>
  `;

  document.getElementById("bkPickup").value = "";
  document.getElementById("bkDrop").value = "";
  document.getElementById("bkPickupLocation").value = document.getElementById("searchLocation").value;
  document.getElementById("bkAddon").value = "";

  document.getElementById("modalBackdrop").style.display="flex";

  const loginPrompt = document.getElementById("loginPrompt");

  if(!state.user){
    loginPrompt.innerHTML = `
      <div style="padding:10px;background:#f7fbff;border-radius:8px">
        <div class="mini muted">You are not logged in. Create an account.</div>
        <div style="display:flex;gap:8px;margin-top:8px">
          <input id="regUser" placeholder="username">
          <input id="regPass" type="password" placeholder="password">
          <button class="btn primary" id="regBtn">Register</button>
        </div>
      </div>`;
    document.getElementById("regBtn").onclick = doRegisterFromModal;
  }else{
    loginPrompt.innerHTML = `<div class="mini muted">Booking as <strong>${state.user.display_name}</strong></div>`;
  }
}

function closeModal(){
  currentBookingCar = null;
  document.getElementById("modalBackdrop").style.display="none";
}

function doRegisterFromModal(){
  const u = document.getElementById("regUser").value.trim();
  const p = document.getElementById("regPass").value.trim();
  if(!u || !p){ alert("Enter username and password"); return; }
  if(registerUser(u,p)){
    alert("Registered!");
    closeModal();
    refreshUserArea();
  }else alert("Registration failed");
}

function confirmBooking(){
  if(!currentBookingCar) return alert("No car selected");

  const pickup = document.getElementById("bkPickup").value.trim();
  const drop = document.getElementById("bkDrop").value.trim();
  const loc = document.getElementById("bkPickupLocation").value.trim();
  const addon = document.getElementById("bkAddon").value;

  if(!pickup || !drop || !loc) return alert("Fill all details");

  if(!state.user) return alert("Login required");

  execSqlNonQuery("INSERT INTO bookings (user_id, car_id, pickup, dropoff, location, addons, ts) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [state.user.id, currentBookingCar.id, pickup, drop, loc, addon, Date.now()]);

  alert("Booking confirmed!");
  closeModal();
}

/************** USER LOGIN/REGISTER **************/
function registerUser(username, password, display_name){
  try{
    execSqlNonQuery("INSERT INTO users (username, password, display_name) VALUES (?, ?, ?)", [username, password, display_name||username]);
    state.user = runQuery("SELECT id, username, display_name FROM users WHERE username=?", [username])[0];
    return true;
  }catch(e){ return false; }
}

function loginUser(username, password){
  const row = runQuery("SELECT id, username, display_name FROM users WHERE username=? AND password=?", [username,password])[0];
  if(row){
    state.user = row;
    persistDb();
    refreshUserArea();
    return true;
  }
  return false;
}

function logoutUser(){
  state.user=null;
  persistDb();
  refreshUserArea();
}

function refreshUserArea(){
  if(state.user){
    userArea.innerHTML = `
      <div class="mini muted">Hi, <strong>${state.user.display_name}</strong></div>
      <button class="btn" id="btnLogout">Logout</button>
    `;
    document.getElementById("btnLogout").onclick = logoutUser;
  }else{
    userArea.innerHTML = `<button class="btn" id="btnOpenLogin">Login</button>`;
    document.getElementById("btnOpenLogin").onclick = openLoginDialog;
  }
}

function openLoginDialog(){
  const u = prompt("Username:");
  if(!u) return;
  const p = prompt("Password:");
  if(!p) return;

  if(loginUser(u,p)) alert("Logged in!");
  else if(confirm("No such user. Create account?"))
    registerUser(u,p) && alert("Registered!");
}

/************** CHATBOT SYSTEM **************/
const chatDrawer = document.getElementById("chatDrawer");
const chatBody = document.getElementById("chatBody");

function toggleChatDrawer(){
  chatDrawer.style.display = chatDrawer.style.display==="flex" ? "none" : "flex";
}

function openChatDrawer(){
  chatDrawer.style.display="flex";
  chatBody.innerHTML="";
  let msgs = runQuery("SELECT sender,text FROM messages ORDER BY ts");
  msgs.forEach(m=>appendMessage(m.sender,m.text));
}

function appendMessage(sender,text){
  let el = document.createElement("div");
  el.className = "message " + (sender==="user"?"user":"ai");
  el.innerText = text;
  chatBody.appendChild(el);
  chatBody.scrollTop = chatBody.scrollHeight;
}

function saveMessage(sender,text){
  execSqlNonQuery("INSERT INTO messages (sender,text,ts) VALUES (?,?,?)",[sender,text,Date.now()]);
}

async function sendChatFromInput(){
  const input = document.getElementById("chatInput");
  const text = input.value.trim();
  if(!text) return;

  appendMessage("user",text);
  saveMessage("user",text);
  input.value="";

  let typing = document.createElement("div");
  typing.className="message ai";
  typing.innerHTML=`<span class="typing"><span class="dot"></span><span class="dot"></span><span class="dot"></span></span> Thinking…`;
  chatBody.appendChild(typing);
  chatBody.scrollTop = chatBody.scrollHeight;

  let aiResp = await getAiSuggestion(text);

  chatBody.removeChild(typing);
  appendMessage("ai",aiResp);
  saveMessage("ai",aiResp);
}

async function getAiSuggestion(text){
  let lower = text.toLowerCase();
  let cars = CAR_DATA.slice();

  const seatMatch = lower.match(/(\d+)\s*(people|person|pax|seats)/);
  if(seatMatch) cars = cars.filter(c=>c.seats >= Number(seatMatch[1]));

  if(/cheap|budget/i.test(lower)) cars = cars.sort((a,b)=>a.pricePerDay-b.pricePerDay).slice(0,3);
  if(/suv|van/i.test(lower)) cars = cars.filter(c=>c.seats>=6);
  if(/electric|ev|tesla/i.test(lower)) cars = cars.filter(c=>c.fuel.toLowerCase().includes("elect"));
  if(/sport|coupe|fast/i.test(lower)) cars = cars.filter(c=>c.pricePerDay>80);

  if(cars.length===0) return "No perfect match found. Try specifying seats, fuel type or budget.";

  let out = "Here are some suggestions:\n\n";
  cars.slice(0,3).forEach(c=>{
    out += `• ${c.name} (${c.make}) — ${c.seats} seats · ${c.fuel} · $${c.pricePerDay}/day\n`;
  });
  return out + "\nWant me to filter more?";
}

/************** BOOT **************/
(async function boot(){
  await initSqlite();
  initUI();

  if(runQuery("SELECT id FROM messages LIMIT 1").length===0){
    execSqlNonQuery("INSERT INTO messages (sender,text,ts) VALUES (?,?,?)",
      ["ai","Hi! I am AI Touch. Ask me for a car recommendation!",Date.now()]);
  }
})();
