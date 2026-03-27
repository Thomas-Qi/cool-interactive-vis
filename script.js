console.log("NEW VERSION LOADED");

const svg = d3.select("#chart");
const tooltip = d3.select("#tooltip");

const width = 1470;
const height = 760;
const margin = { top: 88, right: 340, bottom: 90, left: 90 };
const innerWidth = width - margin.left - margin.right;
const innerHeight = height - margin.top - margin.bottom;

const chartGroup = svg.append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

const xScale = d3.scaleLinear().domain([0, 100]).range([0, innerWidth]);
const yScale = d3.scaleLinear().domain([0, 100]).range([innerHeight, 0]);
const rScale = d3.scaleSqrt().range([7, 24]);

const colorScale = d3.scaleOrdinal()
    .domain(["Pop", "Hip-Hop/Rap", "Dance/Electronic", "R&B/Soul", "Alt/Indie", "Other"])
    .range(["#4e79a7", "#e15759", "#59a14f", "#f28e2b", "#b07aa1", "#9c755f"]);

const xAxisGroup = chartGroup.append("g")
    .attr("transform", `translate(0,${innerHeight})`);

const yAxisGroup = chartGroup.append("g");

const xGridGroup = chartGroup.append("g").attr("class", "grid");
const yGridGroup = chartGroup.append("g").attr("class", "grid");

const pointsGroup = chartGroup.append("g");
const ringGroup = chartGroup.append("g");

svg
    .attr("width", width)
    .attr("height", height)
    .attr("viewBox", `0 0 ${width} ${height}`);

svg.append("text")
    .attr("class", "chart-title")
    .attr("x", margin.left)
    .attr("y", 46)
    .text("Popularity vs. Energy of Top Spotify Songs");

svg.append("text")
    .attr("class", "chart-subtitle")
    .attr("x", margin.left)
    .attr("y", 74)
    .text("Circle size = danceability, color = simplified genre group");

chartGroup.append("text")
    .attr("class", "axis-label")
    .attr("x", innerWidth / 2)
    .attr("y", innerHeight + 45)
    .attr("text-anchor", "middle")
    .text("Energy");

chartGroup.append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -innerHeight / 2)
    .attr("y", -62)
    .attr("text-anchor", "middle")
    .text("Popularity");

const legendGroup = svg.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(${margin.left + innerWidth + 40}, 185)`);

const yearSlider = document.getElementById("yearSlider");
const popSlider = document.getElementById("popSlider");
const applyArtistBtn = document.getElementById("applyArtistBtn");
const resetBtn = document.getElementById("resetBtn");

const yearValue = document.getElementById("yearValue");
const popValue = document.getElementById("popValue");

const songsCountEl = document.getElementById("songsCount");
const avgPopularityEl = document.getElementById("avgPopularity");
const avgEnergyEl = document.getElementById("avgEnergy");
const topSongEl = document.getElementById("topSong");
const selectedSongPanel = document.getElementById("selectedSongPanel");

/* custom dropdown elements */
const genreDropdown = document.getElementById("genreDropdown");
const genreTrigger = document.getElementById("genreTrigger");
const genreTriggerText = document.getElementById("genreTriggerText");
const genreMenu = document.getElementById("genreMenu");

const artistDropdown = document.getElementById("artistDropdown");
const artistTrigger = document.getElementById("artistTrigger");
const artistTriggerText = document.getElementById("artistTriggerText");
const artistMenu = document.getElementById("artistMenu");

let fullData = [];
let selectedSong = null;
let hoveredSong = null;

/* custom dropdown state */
let selectedGenre = "All";
let selectedGenreLabel = "All Genres";

let pendingArtist = "All";
let pendingArtistLabel = "All Artists";
let appliedArtist = "All";

function simplifyGenre(rawGenre) {
    const g = String(rawGenre || "").toLowerCase();

    if (g.includes("pop")) return "Pop";
    if (g.includes("hip hop") || g.includes("rap")) return "Hip-Hop/Rap";
    if (
        g.includes("dance") ||
        g.includes("electro") ||
        g.includes("big room") ||
        g.includes("edm") ||
        g.includes("house") ||
        g.includes("complextro") ||
        g.includes("brostep") ||
        g.includes("trap")
    ) return "Dance/Electronic";
    if (g.includes("soul") || g.includes("r&b")) return "R&B/Soul";
    if (g.includes("indie") || g.includes("alternative") || g.includes("art pop")) return "Alt/Indie";
    return "Other";
}

function escapeHtml(str) {
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function syncLabels() {
    yearValue.textContent = yearSlider.value;
    popValue.textContent = popSlider.value;
}

function sameSong(a, b) {
    if (!a || !b) return false;
    return a.id === b.id;
}

function closeMenus() {
    genreMenu.classList.add("hidden");
    artistMenu.classList.add("hidden");
    genreTrigger.setAttribute("aria-expanded", "false");
    artistTrigger.setAttribute("aria-expanded", "false");
}

function toggleMenu(menu, trigger, otherMenu, otherTrigger) {
    const willOpen = menu.classList.contains("hidden");
    otherMenu.classList.add("hidden");
    otherTrigger.setAttribute("aria-expanded", "false");

    if (willOpen) {
        menu.classList.remove("hidden");
        trigger.setAttribute("aria-expanded", "true");
    } else {
        menu.classList.add("hidden");
        trigger.setAttribute("aria-expanded", "false");
    }
}

function buildMenu(menuEl, items, selectedValue, onSelect) {
    menuEl.innerHTML = "";

    items.forEach(item => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "select-option";
        if (item.value === selectedValue) {
            btn.classList.add("active");
        }
        btn.textContent = item.label;
        btn.addEventListener("click", (event) => {
            event.stopPropagation();
            onSelect(item);
        });
        menuEl.appendChild(btn);
    });
}

function refreshMenus(genreItems, artistItems) {
    buildMenu(genreMenu, genreItems, selectedGenre, (item) => {
        selectedGenre = item.value;
        selectedGenreLabel = item.label;
        genreTriggerText.textContent = item.label;
        selectedSong = null;
        closeMenus();
        refreshMenus(genreItems, artistItems);
        update();
    });

    buildMenu(artistMenu, artistItems, pendingArtist, (item) => {
        pendingArtist = item.value;
        pendingArtistLabel = item.label;
        artistTriggerText.textContent = item.label;
        closeMenus();
        refreshMenus(genreItems, artistItems);
    });
}

function drawLegend() {
    const categories = colorScale.domain();

    const labelMap = {
        "Pop": ["Pop"],
        "Hip-Hop/Rap": ["Hip-Hop", "/ Rap"],
        "Dance/Electronic": ["Dance", "/ Electronic"],
        "R&B/Soul": ["R&B", "/ Soul"],
        "Alt/Indie": ["Alt/Indie"],
        "Other": ["Other"]
    };

    legendGroup.selectAll("*").remove();

    legendGroup.append("rect")
        .attr("x", -18)
        .attr("y", -38)
        .attr("width", 250)
        .attr("height", 320)
        .attr("rx", 18)
        .attr("fill", "#ffffff")
        .attr("stroke", "#d6dbe5")
        .attr("stroke-width", 2);

    legendGroup.append("text")
        .attr("class", "legend-title")
        .attr("x", 0)
        .attr("y", -12)
        .text("Genre Group");

    const rows = legendGroup.selectAll(".legend-row")
        .data(categories)
        .enter()
        .append("g")
        .attr("class", "legend-row")
        .attr("transform", (d, i) => `translate(0, ${i * 46})`);

    rows.append("circle")
        .attr("cx", 12)
        .attr("cy", 12)
        .attr("r", 10)
        .attr("fill", d => colorScale(d));

    rows.append("text")
        .attr("x", 36)
        .attr("y", 8)
        .each(function(d) {
            const lines = labelMap[d] || [d];
            const text = d3.select(this);

            lines.forEach((line, i) => {
                text.append("tspan")
                    .attr("x", 36)
                    .attr("dy", i === 0 ? 0 : 18)
                    .text(line);
            });
        });
}

function updateSummary(filtered) {
    songsCountEl.textContent = filtered.length;

    const avgPopularity = filtered.length
        ? d3.mean(filtered, d => d.popularity).toFixed(1)
        : "0";

    const avgEnergy = filtered.length
        ? d3.mean(filtered, d => d.energy).toFixed(1)
        : "0";

    avgPopularityEl.textContent = avgPopularity;
    avgEnergyEl.textContent = avgEnergy;

    if (filtered.length) {
        const topSong = filtered.reduce(
            (best, d) => d.popularity > best.popularity ? d : best,
            filtered[0]
        );
        topSongEl.textContent = `${topSong.title} — ${topSong.artist}`;
    } else {
        topSongEl.textContent = "No songs in current view";
    }
}

function updateSelectedSongPanel(song) {
    if (!song) {
        selectedSongPanel.className = "selected-empty";
        selectedSongPanel.innerHTML = "Click a circle to inspect one song in detail.";
        return;
    }

    selectedSongPanel.className = "";
    selectedSongPanel.innerHTML = `
      <div class="song-detail-title">${escapeHtml(song.title)}</div>
      <div class="song-detail-artist">${escapeHtml(song.artist)}</div>

      <div class="song-detail-grid">
        <div class="song-detail-item">
          <div class="song-detail-item-label">Year</div>
          <div class="song-detail-item-value">${song.year}</div>
        </div>
        <div class="song-detail-item">
          <div class="song-detail-item-label">Genre Group</div>
          <div class="song-detail-item-value">${escapeHtml(song.genreGroup)}</div>
        </div>
        <div class="song-detail-item">
          <div class="song-detail-item-label">Popularity</div>
          <div class="song-detail-item-value">${song.popularity}</div>
        </div>
        <div class="song-detail-item">
          <div class="song-detail-item-label">Energy</div>
          <div class="song-detail-item-value">${song.energy}</div>
        </div>
        <div class="song-detail-item">
          <div class="song-detail-item-label">Danceability</div>
          <div class="song-detail-item-value">${song.danceability}</div>
        </div>
        <div class="song-detail-item">
          <div class="song-detail-item-label">BPM</div>
          <div class="song-detail-item-value">${song.bpm}</div>
        </div>
        <div class="song-detail-item" style="grid-column: 1 / -1;">
          <div class="song-detail-item-label">Original Genre</div>
          <div class="song-detail-item-value">${escapeHtml(song.rawGenre)}</div>
        </div>
      </div>
    `;
}

function getFilteredData() {
    const maxYear = +yearSlider.value;
    const minPopularity = +popSlider.value;
    const genre = selectedGenre;
    const artist = appliedArtist;

    return fullData.filter(d => {
        const yearOk = d.year <= maxYear;
        const popOk = d.popularity >= minPopularity;
        const genreOk = genre === "All" || d.genreGroup === genre;
        const artistOk = artist === "All" || d.artist === artist;
        return yearOk && popOk && genreOk && artistOk;
    });
}

function drawSelectionRing(song) {
    const ringData = song ? [song] : [];

    const ring = ringGroup.selectAll("circle.selection-ring")
        .data(ringData, d => d.id);

    ring.exit().remove();

    ring.enter()
        .append("circle")
        .attr("class", "selection-ring")
        .merge(ring)
        .attr("cx", d => xScale(d.energy))
        .attr("cy", d => yScale(d.popularity))
        .attr("r", d => rScale(d.danceability) + 7);
}

function update() {
    const filtered = getFilteredData();

    if (selectedSong && !filtered.some(d => sameSong(d, selectedSong))) {
        selectedSong = null;
    }

    updateSummary(filtered);
    updateSelectedSongPanel(selectedSong);

    xAxisGroup.transition().duration(500)
        .call(d3.axisBottom(xScale));

    yAxisGroup.transition().duration(500)
        .call(d3.axisLeft(yScale));

    xGridGroup
        .attr("transform", `translate(0,${innerHeight})`)
        .transition()
        .duration(500)
        .call(d3.axisBottom(xScale).tickSize(-innerHeight).tickFormat(""));

    yGridGroup
        .transition()
        .duration(500)
        .call(d3.axisLeft(yScale).tickSize(-innerWidth).tickFormat(""));

    const circles = pointsGroup.selectAll("circle")
        .data(filtered, d => d.id);

    circles.exit()
        .transition()
        .duration(300)
        .attr("r", 0)
        .style("opacity", 0)
        .remove();

    circles.transition()
        .duration(500)
        .attr("cx", d => xScale(d.energy))
        .attr("cy", d => yScale(d.popularity))
        .attr("r", d => rScale(d.danceability))
        .attr("fill", d => colorScale(d.genreGroup));

    const entered = circles.enter()
        .append("circle")
        .attr("class", "point")
        .attr("cx", d => xScale(d.energy))
        .attr("cy", d => yScale(d.popularity))
        .attr("r", 0)
        .attr("fill", d => colorScale(d.genreGroup))
        .on("mousemove", function(event, d) {
            hoveredSong = d;

            tooltip
                .classed("hidden", false)
                .style("left", `${event.pageX + 14}px`)
                .style("top", `${event.pageY - 28}px`)
                .html(`
                  <strong>${escapeHtml(d.title)}</strong><br>
                  Artist: ${escapeHtml(d.artist)}<br>
                  Year: ${d.year}<br>
                  Genre: ${escapeHtml(d.rawGenre)}<br>
                  Popularity: ${d.popularity}<br>
                  Energy: ${d.energy}<br>
                  Danceability: ${d.danceability}<br>
                  BPM: ${d.bpm}
                `);

            pointsGroup.selectAll("circle")
                .classed("hovered", p => sameSong(p, d));
        })
        .on("mouseleave", function() {
            hoveredSong = null;
            tooltip.classed("hidden", true);
            pointsGroup.selectAll("circle")
                .classed("hovered", false);
        })
        .on("click", function(event, d) {
            event.stopPropagation();

            if (selectedSong && sameSong(selectedSong, d)) {
                selectedSong = null;
            } else {
                selectedSong = d;
            }

            update();
        });

    entered.transition()
        .duration(500)
        .attr("r", d => rScale(d.danceability));

    pointsGroup.selectAll("circle")
        .classed("selected", d => selectedSong && sameSong(d, selectedSong))
        .classed("dimmed", d => selectedSong && !sameSong(d, selectedSong))
        .classed("hovered", d => hoveredSong && sameSong(d, hoveredSong))
        .style("opacity", d => {
            if (!selectedSong) return 0.78;
            return sameSong(d, selectedSong) ? 1 : 0.12;
        });

    drawSelectionRing(selectedSong);
}

function resetAll() {
    yearSlider.value = 2019;
    popSlider.value = 60;

    selectedGenre = "All";
    selectedGenreLabel = "All Genres";
    genreTriggerText.textContent = "All Genres";

    pendingArtist = "All";
    pendingArtistLabel = "All Artists";
    artistTriggerText.textContent = "All Artists";

    appliedArtist = "All";
    selectedSong = null;
    hoveredSong = null;

    syncLabels();
    closeMenus();
    update();
}

d3.csv("data/top50MusicFrom2010-2019.csv").then(rawData => {
    console.log("CSV loaded:", rawData.length, "rows");
    console.log("Columns:", rawData.columns);
    console.log("First row:", rawData[0]);

    const titleKey =
        rawData.columns.find(c => c.toLowerCase().trim() === "title") ||
        rawData.columns.find(c => c.toLowerCase().includes("title")) ||
        rawData.columns[0];

    const artistKey =
        rawData.columns.find(c => c.toLowerCase().includes("artist"));

    const genreKey =
        rawData.columns.find(c => c.toLowerCase().includes("genre"));

    const yearKey =
        rawData.columns.find(c => c.toLowerCase() === "year" || c.toLowerCase().includes("year"));

    const popularityKey =
        rawData.columns.find(c => c.toLowerCase().includes("popularity"));

    const energyKey =
        rawData.columns.find(c => c.toLowerCase().includes("energy"));

    const danceabilityKey =
        rawData.columns.find(c => c.toLowerCase().includes("danceability"));

    const bpmKey =
        rawData.columns.find(c =>
            c.toLowerCase().includes("beats.per.minute") ||
            c.toLowerCase().includes("tempo") ||
            c.toLowerCase().includes("bpm")
        );

    fullData = rawData.map((d, i) => ({
        id: i,
        title: d[titleKey],
        artist: d[artistKey],
        rawGenre: d[genreKey],
        genreGroup: simplifyGenre(d[genreKey]),
        year: +d[yearKey],
        popularity: +d[popularityKey],
        energy: +d[energyKey],
        danceability: +d[danceabilityKey],
        bpm: +d[bpmKey]
    })).filter(d =>
        d.title &&
        d.artist &&
        d.rawGenre &&
        Number.isFinite(d.year) &&
        Number.isFinite(d.popularity) &&
        Number.isFinite(d.energy) &&
        Number.isFinite(d.danceability)
    );

    rScale.domain(d3.extent(fullData, d => d.danceability));

    const genreItems = [
        { value: "All", label: "All Genres" },
        ...Array.from(new Set(fullData.map(d => d.genreGroup)))
            .sort()
            .map(g => ({ value: g, label: g }))
    ];

    const artistItems = [
        { value: "All", label: "All Artists" },
        ...Array.from(new Set(fullData.map(d => d.artist)))
            .sort((a, b) => a.localeCompare(b))
            .map(a => ({ value: a, label: a }))
    ];

    refreshMenus(genreItems, artistItems);
    drawLegend();
    syncLabels();
    update();

    genreTrigger.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleMenu(genreMenu, genreTrigger, artistMenu, artistTrigger);
    });

    artistTrigger.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleMenu(artistMenu, artistTrigger, genreMenu, genreTrigger);
    });

    document.addEventListener("click", () => {
        closeMenus();
    });

    genreMenu.addEventListener("click", (event) => {
        event.stopPropagation();
    });

    artistMenu.addEventListener("click", (event) => {
        event.stopPropagation();
    });

    yearSlider.addEventListener("input", () => {
        selectedSong = null;
        syncLabels();
        update();
    });

    popSlider.addEventListener("input", () => {
        selectedSong = null;
        syncLabels();
        update();
    });

    applyArtistBtn.addEventListener("click", () => {
        appliedArtist = pendingArtist;
        selectedSong = null;
        update();
    });

    resetBtn.addEventListener("click", () => {
        resetAll();
    });

    svg.on("click", () => {
        selectedSong = null;
        update();
    });
}).catch(err => {
    console.error("Failed to load CSV:", err);
});