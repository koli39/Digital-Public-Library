// Digital Public Library & Book Exchange System
// Add your Supabase Project URL and anon/public key below.
// Never place a service_role key in browser code.
const SUPABASE_URL = "https://rqulkjkmugffgpjpprmk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_AvWt76cgduqFuP6ap_ATnw_L1WGBmsC";
const supabaseReady = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase);
const db = supabaseReady ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (selector) => document.querySelector(selector);
let currentUser = null;
let profile = null;
let books = [];
let requests = [];

function toast(message, isError = false) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.toggle("error", isError);
  el.classList.add("show");
  window.setTimeout(() => el.classList.remove("show"), 3200);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[ch]));
}
function showAuth(mode = "login") {
  $("#authView").classList.remove("hidden");
  $("#appView").classList.add("hidden");
  $("#mainNav").classList.add("hidden");
  $("#logoutBtn").classList.add("hidden");
  $("#loginForm").classList.toggle("hidden", mode !== "login");
  $("#registerForm").classList.toggle("hidden", mode !== "register");
  $("#showLogin").classList.toggle("selected", mode === "login");
  $("#showRegister").classList.toggle("selected", mode === "register");
  $("#authMessage").textContent = "";
}
function showApp() {
  $("#authView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
  $("#mainNav").classList.remove("hidden");
  $("#logoutBtn").classList.remove("hidden");
  $("#userLabel").textContent = profile?.full_name || currentUser?.email || "Member";
}
function switchView(view) {
  document.querySelectorAll("#appView .panel").forEach(p => p.classList.toggle("hidden", p.id !== view));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  if (view === "add") updateWantedField();
  window.scrollTo({top: 0, behavior: "smooth"});
}
function updateWantedField() {
  const isExchange = $("#listingType").value === "Exchange";
  $("#wantedLabel").classList.toggle("hidden", !isExchange);
}
function normalizeBook(row) {
  return {...row, owner_name: row.owner_name || "Community member"};
}
function bookCard(book, mine = false) {
  const pending = requests.some(r => r.book_id === book.id && r.requester_id === currentUser.id && r.status === "Pending");
  const badge = book.listing_type === "Donate" ? "DONATION" : "EXCHANGE";
  const action = mine
    ? `<button class="btn btn-outline btn-small" data-action="remove-book" data-id="${escapeHtml(book.id)}">Remove listing</button>`
    : `<button class="btn btn-primary btn-small" data-action="request-book" data-id="${escapeHtml(book.id)}" ${pending || !book.available ? "disabled" : ""}>${pending ? "Request pending" : book.listing_type === "Donate" ? "Request donation" : "Request exchange"}</button>`;
  return `<article class="book-card">
    <div class="book-cover">${book.listing_type === "Donate" ? "🎁" : "📖"}</div>
    <div class="book-content"><span class="tag ${book.listing_type === "Donate" ? "tag-donate" : "tag-exchange"}">${badge}</span>
    <h3>${escapeHtml(book.title)}</h3><p class="author">by ${escapeHtml(book.author)}</p>
    <p class="book-meta">${escapeHtml(book.category)} · ${escapeHtml(book.condition)} · ${escapeHtml(book.area)}</p>
    ${book.listing_type === "Exchange" && book.wanted ? `<p class="wanted"><b>Wants:</b> ${escapeHtml(book.wanted)}</p>` : ""}
    ${book.description ? `<p class="description">${escapeHtml(book.description)}</p>` : ""}
    <p class="owner">Listed by ${escapeHtml(book.owner_name)}</p><div class="card-actions">${action}</div></div></article>`;
}
function requestCard(req, received) {
  const statusClass = req.status.toLowerCase();
  const controls = received && req.status === "Pending"
    ? `<div class="request-actions"><button class="btn btn-primary btn-small" data-action="accept-request" data-id="${req.id}">Accept</button><button class="btn btn-outline btn-small" data-action="decline-request" data-id="${req.id}">Decline</button></div>` : "";
  return `<article class="request-card"><div><b>${escapeHtml(req.book_title)}</b><p>${received ? `Requested by ${escapeHtml(req.requester_name || "Community member")}` : `Request sent to ${escapeHtml(req.owner_name || "Book owner")}`}</p><span class="status ${statusClass}">${escapeHtml(req.status)}</span></div>${controls}</article>`;
}
function render() {
  const query = $("#searchInput").value.trim().toLowerCase();
  const category = $("#categoryFilter").value;
  const type = $("#typeFilter").value;
  const available = books.filter(b => b.available && (!query || [b.title,b.author,b.category,b.area].join(" ").toLowerCase().includes(query)) && (!category || b.category === category) && (!type || b.listing_type === type));
  $("#bookGrid").innerHTML = available.length ? available.map(b => bookCard(b)).join("") : '<div class="empty">No matching books are available right now.</div>';
  const mine = books.filter(b => b.owner_id === currentUser.id);
  $("#myBookGrid").innerHTML = mine.length ? mine.map(b => bookCard(b, true)).join("") : '<div class="empty">You have not listed a book yet. Add or donate your first book.</div>';
  const sent = requests.filter(r => r.requester_id === currentUser.id);
  const received = requests.filter(r => r.owner_id === currentUser.id);
  $("#sentRequests").innerHTML = sent.length ? sent.map(r => requestCard(r, false)).join("") : '<div class="empty">You have not sent any requests.</div>';
  $("#receivedRequests").innerHTML = received.length ? received.map(r => requestCard(r, true)).join("") : '<div class="empty">You have not received any requests.</div>';
  $("#pendingCount").textContent = received.filter(r => r.status === "Pending").length;
  $("#bookTotal").textContent = books.length;
  $("#availableTotal").textContent = books.filter(b => b.available).length;
  $("#requestTotal").textContent = requests.length;
}
async function loadData() {
  const [{data: bookRows, error: bookError}, {data: requestRows, error: requestError}] = await Promise.all([
    db.from("books").select("*").order("created_at", {ascending:false}),
    db.from("book_requests").select("*").order("created_at", {ascending:false})
  ]);
  if (bookError || requestError) throw (bookError || requestError);
  books = (bookRows || []).map(normalizeBook);
  requests = requestRows || [];
  render();
}
async function loadProfile(user) {
  const {data, error} = await db.from("profiles").select("id, full_name").eq("id", user.id).maybeSingle();
  if (error) throw error;
  if (!data) {
    const fullName = user.user_metadata?.full_name || user.email?.split("@")[0] || "Library member";
    const {data: inserted, error: insertError} = await db.from("profiles").insert({id:user.id, full_name:fullName}).select().single();
    if (insertError) throw insertError;
    profile = inserted;
  } else profile = data;
}
async function enterApp(user) {
  currentUser = user;
  await loadProfile(user);
  showApp();
  await loadData();
  $("#notice").textContent = "You are signed in. Book listings and requests are shared with registered community members.";
}
async function handleAuthError(error) {
  $("#authMessage").textContent = error.message || "Something went wrong. Please try again.";
}
$("#showLogin").addEventListener("click", () => showAuth("login"));
$("#showRegister").addEventListener("click", () => showAuth("register"));
$("#loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!db) return handleAuthError({message:"Add your Supabase URL and anon key in app.js before using login."});
  const form = new FormData(event.currentTarget);
  const {data, error} = await db.auth.signInWithPassword({email:form.get("email"), password:form.get("password")});
  if (error) return handleAuthError(error);
  try { await enterApp(data.user); } catch (err) { handleAuthError(err); }
});
$("#registerForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (!db) return handleAuthError({message:"Add your Supabase URL and anon key in app.js before registration."});
  const form = new FormData(event.currentTarget);
  const fullName = String(form.get("full_name")).trim();
  const {data, error} = await db.auth.signUp({
    email:form.get("email"), password:form.get("password"),
    options:{data:{full_name:fullName}}
  });
  if (error) return handleAuthError(error);
  if (data.session) {
    try { await enterApp(data.user); } catch (err) { handleAuthError(err); }
  } else {
    $("#authMessage").textContent = "Registration successful. Check your email to confirm your account, then log in.";
    showAuth("login");
    $("#authMessage").textContent = "Check your email for a confirmation link, then log in.";
  }
});
$("#logoutBtn").addEventListener("click", async () => {
  const {error} = await db.auth.signOut();
  if (error) return toast(error.message, true);
  currentUser = null; profile = null; books = []; requests = [];
  showAuth("login");
});
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.view)));
["searchInput","categoryFilter","typeFilter"].forEach(id => $("#"+id).addEventListener(id === "searchInput" ? "input" : "change", render));
$("#listingType").addEventListener("change", updateWantedField);
$("#bookForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const payload = {
    owner_id:currentUser.id, owner_name:profile.full_name,
    title:String(form.get("title")).trim(), author:String(form.get("author")).trim(),
    category:form.get("category"), condition:form.get("condition"),
    listing_type:form.get("listing_type"), area:String(form.get("area")).trim(),
    wanted:form.get("listing_type") === "Exchange" ? String(form.get("wanted") || "").trim() : "",
    description:String(form.get("description") || "").trim(), available:true
  };
  const {error} = await db.from("books").insert(payload);
  if (error) return toast(error.message, true);
  event.currentTarget.reset(); updateWantedField();
  await loadData(); switchView("mybooks"); toast("Your book has been published.");
});
document.addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const {action,id} = button.dataset;
  button.disabled = true;
  try {
    if (action === "request-book") {
      const book = books.find(b => b.id === id);
      if (!book || book.owner_id === currentUser.id) throw new Error("You cannot request your own book.");
      const {error} = await db.from("book_requests").insert({
        book_id:book.id, book_title:book.title, requester_id:currentUser.id,
        requester_name:profile.full_name, owner_id:book.owner_id, owner_name:book.owner_name,
        status:"Pending"
      });
      if (error) throw error;
      toast("Request sent to the book owner.");
    } else if (action === "accept-request" || action === "decline-request") {
      const status = action === "accept-request" ? "Accepted" : "Declined";
      const {error} = await db.from("book_requests").update({status}).eq("id",id).eq("owner_id",currentUser.id).eq("status","Pending");
      if (error) throw error;
      if (status === "Accepted") {
        const req = requests.find(r => r.id === id);
        if (req?.book_id) {
          const {error:bookError} = await db.from("books").update({available:false}).eq("id",req.book_id).eq("owner_id",currentUser.id);
          if (bookError) throw bookError;
        }
      }
      toast(`Request ${status.toLowerCase()}.`);
    } else if (action === "remove-book") {
      if (!confirm("Remove this book listing?")) return;
      const {error} = await db.from("books").delete().eq("id",id).eq("owner_id",currentUser.id);
      if (error) throw error;
      toast("Book listing removed.");
    }
    await loadData();
  } catch (error) { toast(error.message || "Action failed.", true); }
  finally { button.disabled = false; }
});
async function start() {
  if (!supabaseReady) {
    showAuth("login");
    $("#authMessage").textContent = "Setup required: create a Supabase project, run supabase-schema.sql, then add the Project URL and anon key to app.js.";
    return;
  }
  const {data:{session}, error} = await db.auth.getSession();
  if (error) return showAuth("login");
  if (session?.user) {
    try { await enterApp(session.user); } catch (err) { toast(err.message, true); showAuth("login"); }
  } else showAuth("login");
  db.auth.onAuthStateChange((_event, sessionNow) => {
    if (!sessionNow) { currentUser = null; profile = null; showAuth("login"); }
  });
}
start();
