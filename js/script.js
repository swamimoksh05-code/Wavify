// ─── Wavify – script.js ───────────────────────────────────────────────────────
// Core audio logic preserved. Added: search, shuffle, repeat, now-playing UI.

// ── Free demo tracks (royalty-free from pixabay/samplelib CDNs) ──────────────
const DEMO_TRACKS = [
    { title:"Dreamy Chill",      artist:"NCS",       url:"https://cdn.pixabay.com/audio/2023/06/19/audio_7ce574af5b.mp3", cover:"songs/ncs/cover.jpg",            album:"Sleep Songs" },
    { title:"Funky Beat",        artist:"Wavify",    url:"https://cdn.pixabay.com/audio/2022/10/14/audio_127e89e862.mp3", cover:"songs/Funky_(mood)/cover.jpg",   album:"Go Funky" },
    { title:"Bright Day",        artist:"Wavify",    url:"https://cdn.pixabay.com/audio/2022/11/22/audio_febc508520.mp3", cover:"songs/Bright_(mood)/cover.jpg",  album:"Bright Songs" },
    { title:"Chill Vibes",       artist:"NCS",       url:"https://cdn.pixabay.com/audio/2023/04/13/audio_5a91d62a34.mp3", cover:"songs/Chill_(mood)/cover.jpg",   album:"Just Chill" },
    { title:"Dark Horse",        artist:"Wavify",    url:"https://cdn.pixabay.com/audio/2022/03/15/audio_0b7694ef09.mp3", cover:"songs/Dark_(mood)/cover.jpg",    album:"Dark Horse" },
    { title:"Uplifting Rise",    artist:"NCS",       url:"https://cdn.pixabay.com/audio/2023/09/18/audio_2eb9c48f7f.mp3", cover:"songs/Uplifting_(mood)/cover.jpg",album:"Get Up" },
    { title:"Love in the Air",   artist:"Wavify",    url:"https://cdn.pixabay.com/audio/2022/08/04/audio_2dde668d05.mp3", cover:"songs/Love_(mood)/cover.jpg",    album:"I Love You" },
    { title:"Angry Storm",       artist:"NCS",       url:"https://cdn.pixabay.com/audio/2023/10/10/audio_97d55e2261.mp3", cover:"songs/Angry_(mood)/cover.jpg",   album:"Angry Mood" },
];

// ── State ─────────────────────────────────────────────────────────────────────
let currentSong   = new Audio();
let songs         = [];        // current playlist (array of track objects or filenames)
let currFolder    = "";
let currentIndex  = -1;
let isShuffled    = false;
let repeatMode    = 0;         // 0=off 1=all 2=one
let shuffleOrder  = [];
let isFolderMode  = false;     // true when playing from a local folder

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmt(s) {
    if (isNaN(s) || s < 0) return "00:00";
    const m = Math.floor(s / 60), ss = Math.floor(s % 60);
    return String(m).padStart(2,"0") + ":" + String(ss).padStart(2,"0");
}

function buildShuffleOrder(len) {
    shuffleOrder = [...Array(len).keys()];
    for (let i = len-1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i+1));
        [shuffleOrder[i], shuffleOrder[j]] = [shuffleOrder[j], shuffleOrder[i]];
    }
}

function trackTitle(t) {
    if (typeof t === "object") return t.title;
    return decodeURIComponent(t).replace(".mp3","");
}

function trackArtist(t) {
    if (typeof t === "object") return t.artist;
    return "Wavify";
}

function trackCover(t) {
    if (typeof t === "object") return t.cover || "img/music.svg";
    return "img/music.svg";
}

function trackSrc(t) {
    if (typeof t === "object") return t.url;
    return "/" + currFolder + "/" + t;
}

// ── Play a track ──────────────────────────────────────────────────────────────
function playMusic(indexOrTrack, pause = false) {
    let track;
    if (typeof indexOrTrack === "number") {
        currentIndex = indexOrTrack;
        track = songs[currentIndex];
    } else {
        track = indexOrTrack;
        currentIndex = songs.indexOf(track);
    }

    currentSong.src = trackSrc(track);
    if (!pause) {
        currentSong.play().catch(()=>{});
        setPlayState(true);
    }

    // Update playbar info
    document.getElementById("songinfoTitle").textContent = trackTitle(track);
    document.getElementById("songinfoArtist").textContent = trackArtist(track);
    document.getElementById("songtime").textContent = "00:00 / 00:00";

    // Update album art in playbar
    const artEl = document.getElementById("nowPlayingArt");
    const cover = trackCover(track);
    if (cover && cover !== "img/music.svg") {
        artEl.innerHTML = `<img src="${cover}" alt="cover">`;
    } else {
        artEl.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="#7C3AED" stroke-width="1.5"/><circle cx="12" cy="12" r="3" fill="#7C3AED"/></svg>`;
    }

    highlightPlayingSong();
}

function setPlayState(playing) {
    document.getElementById("playIcon").classList.toggle("hidden", playing);
    document.getElementById("pauseIcon").classList.toggle("hidden", !playing);
}

// ── Highlight active song in sidebar ─────────────────────────────────────────
function highlightPlayingSong() {
    document.querySelectorAll(".songList ul li").forEach((li, i) => {
        const isPlaying = i === currentIndex;
        li.classList.toggle("playing", isPlaying);
        const bars = li.querySelector(".bars");
        const playImg = li.querySelector(".playnow img");
        if (bars) bars.style.display = isPlaying && !currentSong.paused ? "flex" : "none";
        if (playImg) playImg.style.display = isPlaying && !currentSong.paused ? "none" : "block";
    });
}

// ── Load songs from a local folder (original logic) ──────────────────────────
async function getSongs(folder) {
    isFolderMode = true;
    currFolder = folder;
    const res = await fetch(`/${folder}/`);
    const html = await res.text();
    const div = document.createElement("div");
    div.innerHTML = html;
    const links = Array.from(div.getElementsByTagName("a"));
    songs = links
        .filter(a => a.href.endsWith(".mp3"))
        .map(a => a.href.split(`/${folder}/`)[1]);

    renderSongList();
    return songs;
}

// ── Load demo tracks as playlist ─────────────────────────────────────────────
function loadDemoPlaylist(subset) {
    isFolderMode = false;
    songs = subset || DEMO_TRACKS;
    renderSongList();
}

// ── Render song list in sidebar ───────────────────────────────────────────────
function renderSongList() {
    const ul = document.getElementById("songListUL");
    ul.innerHTML = "";
    songs.forEach((track, i) => {
        const li = document.createElement("li");
        li.innerHTML = `
            <img class="invert" width="28" src="img/music.svg" alt="">
            <div class="info">
                <div class="track-name">${trackTitle(track)}</div>
                <div class="track-artist">${trackArtist(track)}</div>
            </div>
            <div class="playnow">
                <span>Play</span>
                <div class="bars" style="display:none"><span></span><span></span><span></span></div>
                <img class="invert" src="img/play.svg" alt="" width="14">
            </div>`;
        li.addEventListener("click", () => playMusic(i));
        ul.appendChild(li);
    });
}

// ── Display album cards ───────────────────────────────────────────────────────
async function displayAlbums() {
    const cardContainer = document.getElementById("cardContainer");
    cardContainer.innerHTML = "";

    try {
        const res  = await fetch("/songs/");
        const html = await res.text();
        const div  = document.createElement("div");
        div.innerHTML = html;
        const anchors = Array.from(div.getElementsByTagName("a"));

        for (const a of anchors) {
            if (!a.href.includes("/songs") || a.href.includes(".htaccess")) continue;
            const folder = a.href.split("/").slice(-2)[0];
            try {
                const info = await (await fetch(`/songs/${folder}/info.json`)).json();
                const card = document.createElement("div");
                card.className = "card";
                card.dataset.folder = folder;
                card.innerHTML = `
                    <div class="card-img-wrap">
                        <img src="/songs/${folder}/cover.jpg" alt="${info.title}"
                             onerror="this.src='img/cover.jpg'">
                        <div class="card-play">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                                <path d="M5 3L19 12L5 21V3Z"/>
                            </svg>
                        </div>
                    </div>
                    <h2>${info.title}</h2>
                    <p>${info.description}</p>`;
                card.addEventListener("click", async () => {
                    document.querySelectorAll(".card").forEach(c => c.classList.remove("active-card"));
                    card.classList.add("active-card");
                    songs = await getSongs(`songs/${folder}`);
                    if (songs.length > 0) playMusic(0);
                });
                cardContainer.appendChild(card);
            } catch(e) {}
        }
    } catch(e) {
        // Fallback: show demo playlist cards if server folder listing fails
        showDemoCards();
    }

    if (cardContainer.children.length === 0) showDemoCards();
}

function showDemoCards() {
    const cardContainer = document.getElementById("cardContainer");
    const albums = {};
    DEMO_TRACKS.forEach(t => { if (!albums[t.album]) albums[t.album] = t; });
    Object.values(albums).forEach(t => {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
            <div class="card-img-wrap">
                <img src="${t.cover}" alt="${t.album}" onerror="this.src='img/cover.jpg'">
                <div class="card-play">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><path d="M5 3L19 12L5 21V3Z"/></svg>
                </div>
            </div>
            <h2>${t.album}</h2>
            <p>${t.artist}</p>`;
        card.addEventListener("click", () => {
            document.querySelectorAll(".card").forEach(c => c.classList.remove("active-card"));
            card.classList.add("active-card");
            const subset = DEMO_TRACKS.filter(tr => tr.album === t.album);
            loadDemoPlaylist(subset.length ? subset : DEMO_TRACKS);
            playMusic(0);
        });
        cardContainer.appendChild(card);
    });
}

// ── Search ────────────────────────────────────────────────────────────────────
function doSearch(query) {
    const q = query.trim().toLowerCase();
    const homeView   = document.getElementById("homeView");
    const searchView = document.getElementById("searchView");
    const clearBtn   = document.getElementById("clearSearch");

    if (!q) {
        homeView.classList.remove("hidden");
        searchView.classList.add("hidden");
        clearBtn.classList.remove("visible");
        return;
    }

    clearBtn.classList.add("visible");
    homeView.classList.add("hidden");
    searchView.classList.remove("hidden");

    // Search across DEMO_TRACKS + current songs
    const pool = [...DEMO_TRACKS];
    const results = pool.filter(t =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );

    const container = document.getElementById("searchResults");
    document.getElementById("searchResultCount").textContent =
        results.length ? `${results.length} result${results.length>1?"s":""}` : "";

    if (!results.length) {
        container.innerHTML = `<div class="no-results">No results for "<strong>${query}</strong>"</div>`;
        return;
    }

    container.innerHTML = "";
    results.forEach((t, i) => {
        const item = document.createElement("div");
        item.className = "search-item";
        item.innerHTML = `
            <div class="search-item-num">${i+1}</div>
            <img class="search-item-art" src="${t.cover}" alt="" onerror="this.src='img/cover.jpg'">
            <div class="search-item-info">
                <div class="s-title">${t.title}</div>
                <div class="s-album">${t.album} · ${t.artist}</div>
            </div>
            <div class="search-item-play">▶ Play</div>`;
        item.addEventListener("click", () => {
            // Load demo tracks and jump to this one
            loadDemoPlaylist(DEMO_TRACKS);
            const idx = DEMO_TRACKS.findIndex(tr => tr.title === t.title);
            playMusic(idx >= 0 ? idx : 0);
            document.querySelectorAll(".search-item").forEach(el => el.classList.remove("playing"));
            item.classList.add("playing");
        });
        container.appendChild(item);
    });
}

// ── Next / Prev logic with shuffle + repeat ───────────────────────────────────
function getNextIndex() {
    if (songs.length === 0) return -1;
    if (repeatMode === 2) return currentIndex; // repeat one
    if (isShuffled) {
        const pos = shuffleOrder.indexOf(currentIndex);
        if (pos === shuffleOrder.length - 1) {
            if (repeatMode === 1) { buildShuffleOrder(songs.length); return shuffleOrder[0]; }
            return -1;
        }
        return shuffleOrder[pos + 1];
    }
    if (currentIndex + 1 < songs.length) return currentIndex + 1;
    if (repeatMode === 1) return 0;
    return -1;
}

function getPrevIndex() {
    if (songs.length === 0) return -1;
    if (isShuffled) {
        const pos = shuffleOrder.indexOf(currentIndex);
        return pos > 0 ? shuffleOrder[pos - 1] : shuffleOrder[0];
    }
    return currentIndex > 0 ? currentIndex - 1 : 0;
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function main() {
    // Load demo tracks by default
    loadDemoPlaylist(DEMO_TRACKS);
    playMusic(0, true);  // load but don't autoplay

    // Try to display local album cards (falls back to demo cards)
    await displayAlbums();

    // ── Play / Pause ──────────────────────────────────────────────────────────
    document.getElementById("play").addEventListener("click", () => {
        if (currentSong.paused) {
            currentSong.play().catch(()=>{});
            setPlayState(true);
        } else {
            currentSong.pause();
            setPlayState(false);
        }
        highlightPlayingSong();
    });

    // ── Previous ──────────────────────────────────────────────────────────────
    document.getElementById("previous").addEventListener("click", () => {
        if (currentSong.currentTime > 3) { currentSong.currentTime = 0; return; }
        const idx = getPrevIndex();
        if (idx >= 0) playMusic(idx);
    });

    // ── Next ──────────────────────────────────────────────────────────────────
    document.getElementById("next").addEventListener("click", () => {
        const idx = getNextIndex();
        if (idx >= 0) playMusic(idx);
    });

    // ── Auto-next ─────────────────────────────────────────────────────────────
    currentSong.addEventListener("ended", () => {
        const idx = getNextIndex();
        if (idx >= 0) playMusic(idx);
        else setPlayState(false);
    });

    // ── Seekbar ───────────────────────────────────────────────────────────────
    document.getElementById("seekbar").addEventListener("click", e => {
        const rect = e.currentTarget.getBoundingClientRect();
        const pct  = (e.clientX - rect.left) / rect.width;
        currentSong.currentTime = currentSong.duration * pct || 0;
    });

    // ── Time update ───────────────────────────────────────────────────────────
    currentSong.addEventListener("timeupdate", () => {
        const pct = (currentSong.currentTime / currentSong.duration) * 100 || 0;
        document.getElementById("seekbarFill").style.width = pct + "%";
        document.getElementById("seekCircle").style.left  = pct + "%";
        document.getElementById("songtime").textContent =
            fmt(currentSong.currentTime) + " / " + fmt(currentSong.duration);
    });

    // ── Volume ────────────────────────────────────────────────────────────────
    const volRange = document.getElementById("volumeRange");
    currentSong.volume = volRange.value / 100;

    volRange.addEventListener("input", e => {
        const v = parseInt(e.target.value) / 100;
        currentSong.volume = v;
        document.getElementById("volIcon").src = v === 0 ? "img/mute.svg" : "img/volume.svg";
    });

    document.getElementById("volIcon").addEventListener("click", () => {
        if (currentSong.volume > 0) {
            currentSong.volume = 0;
            volRange.value = 0;
            document.getElementById("volIcon").src = "img/mute.svg";
        } else {
            currentSong.volume = 0.8;
            volRange.value = 80;
            document.getElementById("volIcon").src = "img/volume.svg";
        }
    });

    // ── Shuffle ───────────────────────────────────────────────────────────────
    document.getElementById("shuffleBtn").addEventListener("click", () => {
        isShuffled = !isShuffled;
        document.getElementById("shuffleBtn").classList.toggle("active", isShuffled);
        if (isShuffled) buildShuffleOrder(songs.length);
    });

    // ── Repeat ────────────────────────────────────────────────────────────────
    const repeatBtn  = document.getElementById("repeatBtn");
    const repeatTips = ["Repeat: Off", "Repeat: All", "Repeat: One"];
    repeatBtn.addEventListener("click", () => {
        repeatMode = (repeatMode + 1) % 3;
        repeatBtn.classList.toggle("active", repeatMode > 0);
        repeatBtn.title = repeatTips[repeatMode];
        // Show "1" badge on repeat-one
        repeatBtn.querySelector("svg").style.opacity = repeatMode === 0 ? ".5" : "1";
    });

    // ── Hamburger / Sidebar ───────────────────────────────────────────────────
    document.getElementById("hamburgerBtn").addEventListener("click", () => {
        document.getElementById("sidebar").classList.add("open");
    });
    document.getElementById("closeSidebar").addEventListener("click", () => {
        document.getElementById("sidebar").classList.remove("open");
    });

    // ── Search ────────────────────────────────────────────────────────────────
    const searchInput = document.getElementById("searchInput");
    searchInput.addEventListener("input", () => doSearch(searchInput.value));

    document.getElementById("clearSearch").addEventListener("click", () => {
        searchInput.value = "";
        doSearch("");
        searchInput.focus();
    });

    // ── Keyboard shortcuts ────────────────────────────────────────────────────
    document.addEventListener("keydown", e => {
        if (e.target.tagName === "INPUT") return;
        if (e.code === "Space") {
            e.preventDefault();
            document.getElementById("play").click();
        }
        if (e.code === "ArrowRight") document.getElementById("next").click();
        if (e.code === "ArrowLeft")  document.getElementById("previous").click();
    });
}

main();
