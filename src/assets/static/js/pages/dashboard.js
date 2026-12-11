const DATA_URL = "assets/static/data.json"
let charts = []
let barChart = null
let dashData = null
let activeTimeframe = "12m"
let accentColor = localStorage.getItem("dash-accent") || "#435ebe"

const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

const makeAvatar = (src, sizeClass, alt) => {
  const wrap = el("div", `avatar ${sizeClass}`)
  const img = el("img")
  img.src = src
  img.alt = alt
  wrap.appendChild(img)
  return wrap
}

const mountChart = (selector, options) => {
  const target = document.querySelector(selector)
  if (!target) return null
  const chart = new ApexCharts(target, options)
  chart.render()
  charts.push(chart)
  return chart
}

const sparklineOptions = (color, data) => ({
  series: [{ name: "Visits", data }],
  chart: { height: 75, type: "area", toolbar: { show: false }, sparkline: { enabled: true } },
  colors: [color],
  stroke: { curve: "smooth", width: 2.5 },
  fill: { type: "gradient", gradient: { opacityFrom: 0.35, opacityTo: 0.05 } },
  tooltip: { fixed: { enabled: false }, x: { show: false }, marker: { show: false } },
})

const applyAccent = (color) => {
  accentColor = color
  localStorage.setItem("dash-accent", color)
  document.documentElement.style.setProperty("--dash-accent", color)
  document.querySelectorAll("#accent-picker .accent-dot").forEach((b) => {
    b.classList.toggle("active", b.dataset.color === color)
  })
  document.querySelectorAll("#timeframe-tabs button.active").forEach((b) => {
    b.style.backgroundColor = color
    b.style.borderColor = color
  })
  if (barChart) barChart.updateOptions({ colors: [color] })
}

const openDetailModal = ({ name, subtitle, body, avatar }) => {
  document.getElementById("modal-avatar").src = avatar
  document.getElementById("modal-avatar").alt = name
  document.getElementById("modal-title").textContent = name
  document.getElementById("modal-sub").textContent = subtitle
  document.getElementById("modal-body").textContent = body
  document.getElementById("modal-reply-input").value = ""
  document.getElementById("modal-reply-status").classList.add("d-none")
  window.bootstrap?.Modal.getOrCreateInstance(document.getElementById("detail-modal")).show()
}

const renderStats = (stats) => {
  document.getElementById("stats-cards").replaceChildren(
    ...stats.map((s) => {
      const up = s.trend?.startsWith("+")
      const col = el("div", "col-6 col-lg-3 col-md-6")
      col.innerHTML = `
        <div class="card kpi-card"><div class="card-body px-4 py-4-5"><div class="row align-items-center">
          <div class="col-md-4 col-lg-12 col-xl-12 col-xxl-5 d-flex justify-content-start">
            <div class="stats-icon mb-2"><i></i></div>
          </div>
          <div class="col-md-8 col-lg-12 col-xl-12 col-xxl-7">
            <h6 class="text-muted font-semibold mb-1"></h6>
            <h5 class="font-extrabold mb-1"></h5>
            <span class="badge rounded-pill"></span>
          </div>
        </div></div></div>`
      col.querySelector(".stats-icon").classList.add(s.color)
      col.querySelector("i").className = s.icon
      col.querySelector("h6").textContent = s.label
      col.querySelector("h5").textContent = s.value
      const badge = col.querySelector(".badge")
      badge.classList.add(up ? "bg-light-success" : "bg-light-danger", up ? "text-success" : "text-danger")
      badge.textContent = `${up ? "↑" : "↓"} ${s.trend}`
      return col
    })
  )
}

const renderProfile = (user) => {
  const wrap = el("div", "d-flex align-items-center")
  const info = el("div", "ms-3 name")
  info.append(
    el("h5", "font-bold mb-0", user.name),
    el("h6", "text-muted mb-1", user.handle),
    el("span", "badge bg-light-primary text-primary rounded-pill", user.role)
  )
  wrap.append(makeAvatar(user.avatar, "avatar-xl", user.name), info)
  document.getElementById("user-profile").replaceChildren(wrap)
}

const makeMessageRow = (m) => {
  const row = el("div", "recent-message d-flex px-3 py-2 align-items-center")
  const meta = el("div", "name ms-3")
  meta.append(el("h6", "mb-0 font-bold", m.name), el("small", "text-muted", m.handle))
  row.append(makeAvatar(m.avatar, "avatar-lg", m.name), meta)
  row.addEventListener("click", () =>
    openDetailModal({
      name: m.name,
      subtitle: `${m.handle} · ${m.time || "Just now"}`,
      body: m.preview || "Direct conversation thread.",
      avatar: m.avatar,
    })
  )
  return row
}

const renderMessages = (messages) => {
  document.getElementById("recent-messages").replaceChildren(...messages.map(makeMessageRow))
}

const renderComments = (query = "") => {
  const q = query.trim().toLowerCase()
  const filtered = (dashData?.comments || []).filter(
    (c) => c.name.toLowerCase().includes(q) || c.comment.toLowerCase().includes(q)
  )
  document.getElementById("comments-count").textContent = filtered.length
  const tbody = document.getElementById("comments-body")
  if (!filtered.length) {
    const tr = el("tr")
    const td = el("td", "text-center text-muted py-4", "No matching comments")
    td.colSpan = 2
    tr.appendChild(td)
    tbody.replaceChildren(tr)
    return
  }
  tbody.replaceChildren(
    ...filtered.map((c) => {
      const tr = el("tr")
      const tdName = el("td", "col-3")
      const box = el("div", "d-flex align-items-center")
      box.append(makeAvatar(c.avatar, "avatar-md", c.name), el("p", "font-bold ms-3 mb-0", c.name))
      tdName.appendChild(box)
      const tdText = el("td", "col-auto")
      tdText.appendChild(el("p", "mb-0", c.comment))
      tr.append(tdName, tdText)
      tr.addEventListener("click", () =>
        openDetailModal({ name: c.name, subtitle: `Comment · ${c.time || "Recent"}`, body: c.comment, avatar: c.avatar })
      )
      return tr
    })
  )
}

const renderRegions = (regions) => {
  document.getElementById("region-stats").replaceChildren(
    ...regions.map((r) => {
      const row = el("div", "row mb-3 align-items-center")
      row.innerHTML = `
        <div class="col-7 d-flex align-items-center">
          <svg class="bi" width="10" height="10"><use xlink:href="assets/static/images/bootstrap-icons.svg#circle-fill" /></svg>
          <h6 class="mb-0 ms-2 fw-semibold"></h6>
        </div>
        <div class="col-5"><h6 class="mb-0 text-end fw-bold"></h6></div>
        <div class="col-12 mt-1"><div></div></div>`
      row.querySelector("svg").classList.add(r.dotClass)
      row.querySelector(".col-7 h6").textContent = r.label
      row.querySelector(".col-5 h6").textContent = r.total
      row.querySelector(".col-12 div").id = `chart-${r.id}`
      return row
    })
  )
  regions.forEach((r) => mountChart(`#chart-${r.id}`, sparklineOptions(r.color, r.values)))
}

const setTimeframe = (tf) => {
  activeTimeframe = tf
  const frame = dashData?.profileVisit?.timeframes?.[tf]
  if (!frame || !barChart) return
  document.querySelectorAll("#timeframe-tabs button").forEach((b) => {
    const on = b.dataset.tf === tf
    b.className = `btn px-3 ${on ? "btn-accent active" : "btn-outline-secondary"} ${
      b.dataset.tf === "7d" ? "rounded-start-pill" : b.dataset.tf === "12m" ? "rounded-end-pill" : ""
    }`
    b.style.backgroundColor = on ? accentColor : ""
    b.style.borderColor = on ? accentColor : ""
  })
  barChart.updateOptions({
    xaxis: { categories: frame.labels },
    series: [{ name: dashData.profileVisit.seriesName, data: frame.values }],
  })
}

const renderDashboard = (data) => {
  charts.forEach((c) => c.destroy())
  charts = []
  dashData = data

  renderStats(data.stats || [])
  renderProfile(data.user)
  renderMessages(data.messages || [])
  renderComments(document.getElementById("comment-search").value)
  renderRegions(data.regions || [])

  const initialFrame = data.profileVisit.timeframes[activeTimeframe]
  barChart = mountChart("#chart-profile-visit", {
    chart: { type: "bar", height: 300, toolbar: { show: false } },
    plotOptions: { bar: { borderRadius: 6, columnWidth: "48%" } },
    grid: { strokeDashArray: 4 },
    dataLabels: { enabled: false },
    series: [{ name: data.profileVisit.seriesName, data: initialFrame.values }],
    colors: [accentColor],
    xaxis: { categories: initialFrame.labels },
  })

  mountChart("#chart-visitors-profile", {
    series: data.visitorsProfile.values,
    labels: data.visitorsProfile.labels,
    colors: data.visitorsProfile.colors,
    chart: { type: "donut", width: "100%", height: "320px" },
    legend: { position: "bottom" },
    plotOptions: { pie: { donut: { size: "62%" } } },
  })

  applyAccent(accentColor)
  document.getElementById("last-updated").textContent =
    `Updated ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
}

const loadDashboard = async () => {
  const errBox = document.getElementById("dashboard-error")
  errBox.classList.add("d-none")
  try {
    const res = await fetch(`${DATA_URL}?t=${Date.now()}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    renderDashboard(await res.json())
  } catch (err) {
    errBox.textContent = `Failed to load dashboard data (${err.message}).`
    errBox.classList.remove("d-none")
  }
}

document.getElementById("comment-search").addEventListener("input", (e) => renderComments(e.target.value))
document.getElementById("refresh-data").addEventListener("click", loadDashboard)
document.querySelectorAll("#accent-picker .accent-dot").forEach((b) =>
  b.addEventListener("click", () => applyAccent(b.dataset.color))
)
document.querySelectorAll("#timeframe-tabs button").forEach((b) =>
  b.addEventListener("click", () => setTimeframe(b.dataset.tf))
)
document.getElementById("modal-reply-form").addEventListener("submit", (e) => {
  e.preventDefault()
  const input = document.getElementById("modal-reply-input")
  const text = input.value.trim()
  if (!text) return
  const status = document.getElementById("modal-reply-status")
  status.textContent = `Reply sent: "${text}"`
  status.classList.remove("d-none")
  input.value = ""
})

const msgForm = document.getElementById("new-message-form")
document.getElementById("toggle-message-btn").addEventListener("click", () => {
  msgForm.classList.toggle("d-none")
  if (!msgForm.classList.contains("d-none")) document.getElementById("new-message-name").focus()
})
msgForm.addEventListener("submit", (e) => {
  e.preventDefault()
  const input = document.getElementById("new-message-name")
  const name = input.value.trim()
  if (!name) return
  document.getElementById("recent-messages").prepend(
    makeMessageRow({
      name,
      handle: `@${name.toLowerCase().replace(/\s+/g, "")}`,
      avatar: "assets/static/images/faces/1.jpg",
      preview: "New conversation started.",
    })
  )
  input.value = ""
  msgForm.classList.add("d-none")
})

loadDashboard()
