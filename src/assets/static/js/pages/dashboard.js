const DATA_URL = "assets/static/data.json"
let charts = []
let allComments = []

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
  if (!target) return
  const chart = new ApexCharts(target, options)
  chart.render()
  charts.push(chart)
}

const sparklineOptions = (color, data) => ({
  series: [{ name: "Visits", data }],
  chart: { height: 80, type: "area", toolbar: { show: false } },
  colors: [color],
  stroke: { width: 2 },
  grid: { show: false },
  dataLabels: { enabled: false },
  xaxis: {
    labels: { show: false },
    axisBorder: { show: false },
    axisTicks: { show: false },
  },
  yaxis: { labels: { show: false } },
})

const renderStats = (stats) => {
  const container = document.getElementById("stats-cards")
  container.replaceChildren(
    ...stats.map((s) => {
      const col = el("div", "col-6 col-lg-3 col-md-6")
      col.innerHTML = `
        <div class="card"><div class="card-body px-4 py-4-5"><div class="row">
          <div class="col-md-4 col-lg-12 col-xl-12 col-xxl-5 d-flex justify-content-start">
            <div class="stats-icon mb-2"><i></i></div>
          </div>
          <div class="col-md-8 col-lg-12 col-xl-12 col-xxl-7">
            <h6 class="text-muted font-semibold"></h6>
            <h6 class="font-extrabold mb-0"></h6>
          </div>
        </div></div></div>`
      col.querySelector(".stats-icon").classList.add(s.color)
      col.querySelector("i").className = s.icon
      const [title, val] = col.querySelectorAll("h6")
      title.textContent = s.label
      val.textContent = s.value
      return col
    })
  )
}

const renderProfile = (user) => {
  const wrap = el("div", "d-flex align-items-center")
  const info = el("div", "ms-3 name")
  info.append(
    el("h5", "font-bold mb-0", user.name),
    el("h6", "text-muted mb-0", user.handle),
    el("small", "text-primary", user.role)
  )
  wrap.append(makeAvatar(user.avatar, "avatar-xl", user.name), info)
  document.getElementById("user-profile").replaceChildren(wrap)
}

const renderMessages = (messages) => {
  document.getElementById("recent-messages").replaceChildren(
    ...messages.map((m) => {
      const row = el("div", "recent-message d-flex px-4 py-3")
      const meta = el("div", "name ms-4")
      meta.append(el("h5", "mb-1", m.name), el("h6", "text-muted mb-0", m.handle))
      row.append(makeAvatar(m.avatar, "avatar-lg", m.name), meta)
      return row
    })
  )
}

const renderComments = (query = "") => {
  const q = query.trim().toLowerCase()
  const filtered = allComments.filter(
    (c) => c.name.toLowerCase().includes(q) || c.comment.toLowerCase().includes(q)
  )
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
      return tr
    })
  )
}

const renderRegions = (regions) => {
  const container = document.getElementById("region-stats")
  container.replaceChildren(
    ...regions.map((r) => {
      const row = el("div", "row mb-2")
      row.innerHTML = `
        <div class="col-7 d-flex align-items-center">
          <svg class="bi" width="10" height="10"><use xlink:href="assets/static/images/bootstrap-icons.svg#circle-fill" /></svg>
          <h5 class="mb-0 ms-3"></h5>
        </div>
        <div class="col-5"><h5 class="mb-0 text-end"></h5></div>
        <div class="col-12"><div></div></div>`
      row.querySelector("svg").classList.add(r.dotClass)
      row.querySelector(".col-7 h5").textContent = r.label
      row.querySelector(".col-5 h5").textContent = r.total
      row.querySelector(".col-12 div").id = `chart-${r.id}`
      return row
    })
  )
  regions.forEach((r) => mountChart(`#chart-${r.id}`, sparklineOptions(r.color, r.values)))
}

const renderDashboard = (data) => {
  charts.forEach((c) => c.destroy())
  charts = []
  allComments = data.comments || []

  renderStats(data.stats || [])
  renderProfile(data.user)
  renderMessages(data.messages || [])
  renderComments(document.getElementById("comment-search").value)
  renderRegions(data.regions || [])

  mountChart("#chart-profile-visit", {
    chart: { type: "bar", height: 300 },
    dataLabels: { enabled: false },
    series: [{ name: data.profileVisit.seriesName, data: data.profileVisit.values }],
    colors: "#435ebe",
    xaxis: { categories: data.profileVisit.months },
  })

  mountChart("#chart-visitors-profile", {
    series: data.visitorsProfile.values,
    labels: data.visitorsProfile.labels,
    colors: data.visitorsProfile.colors,
    chart: { type: "donut", width: "100%", height: "350px" },
    legend: { position: "bottom" },
    plotOptions: { pie: { donut: { size: "30%" } } },
  })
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
  const list = document.getElementById("recent-messages")
  const row = el("div", "recent-message d-flex px-4 py-3")
  const meta = el("div", "name ms-4")
  meta.append(el("h5", "mb-1", name), el("h6", "text-muted mb-0", `@${name.toLowerCase().replace(/\s+/g, "")}`))
  row.append(makeAvatar("assets/static/images/faces/1.jpg", "avatar-lg", name), meta)
  list.prepend(row)
  input.value = ""
  msgForm.classList.add("d-none")
})

loadDashboard()
