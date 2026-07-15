import { Controller } from "@hotwired/stimulus"

// Fleet Controller — polls /executions/list every 5s, rebuilds card grid, manages gate modal
export default class extends Controller {
  static targets = ["gateCount", "gateModal", "gateList", "grid", "statusIndicator"]
  static values = {
    url: String,
    pollInterval: { type: Number, default: 5000 }
  }

  connect() {
    this.refresh()
    this.startPolling()
  }

  disconnect() {
    this.stopPolling()
  }

  startPolling() {
    if (this._pollTimer) return
    this._pollTimer = setInterval(() => {
      this.refresh()
    }, this.pollIntervalValue)
  }

  stopPolling() {
    if (this._pollTimer) {
      clearInterval(this._pollTimer)
      this._pollTimer = null
    }
  }

  async refresh() {
    try {
      const response = await fetch(this.urlValue)
      if (!response.ok) return

      const executions = await response.json()

      // Update stats
      const total = executions.length
      const running = executions.filter(e => e.status === "running").length
      const gates = executions.filter(e => e.status === "awaiting_input").length
      const errors = executions.filter(e => e.status === "failed" || e.status === "error").length

      this.updateStat(".stat-card:nth-child(1) .text-2xl", total)
      this.updateStat(".stat-card:nth-child(2) .text-2xl", running)
      this.updateStat(".stat-card:nth-child(3) .text-2xl", gates)
      this.updateStat(".stat-card:nth-child(4) .text-2xl", errors)

      // Update gate count badge
      if (this.hasGateCountTarget) {
        this.gateCountTarget.textContent = gates
      }

      // Find the card grid
      const grid = this.hasGridTarget ? this.gridTarget : document.querySelector('[data-filter-target="grid"]')
      if (!grid) return

      // Rebuild the card grid from JSON data
      // Get active filter state
      const activeFilter = document.querySelector('[data-filter-target="statusFilter"].active')
      const activeStatus = activeFilter ? activeFilter.dataset.status : "all"
      const searchInput = document.querySelector('[data-filter-target="search"]')
      const searchQuery = searchInput ? searchInput.value.toLowerCase().trim() : ""

      // Build cards
      let cardsHtml = ""
      let visibleCount = 0

      executions.forEach(exec => {
        const matched = this.matchesFilter(exec, activeStatus, searchQuery)
        if (matched) visibleCount++

        const style = matched ? "" : ' style="display:none"'
        cardsHtml += this.buildCardHtml(exec) + '\n'
      })

      // Use innerHTML for the card grid — each card is a self-contained Turbo-friendly element
      grid.innerHTML = cardsHtml

      // Show/hide empty filter state
      let emptyEl = document.querySelector(".empty-filter-state")
      if (visibleCount === 0 && executions.length > 0) {
        if (!emptyEl) {
          emptyEl = document.createElement("div")
          emptyEl.className = "empty-filter-state col-span-full text-center py-16"
          emptyEl.innerHTML = `
            <div class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-800 mb-3">
              <svg class="w-6 h-6 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
            </div>
            <p class="text-slate-400 text-sm">No executions match your filters.</p>
            <p class="text-slate-500 text-xs mt-1">Try adjusting your search or status filter.</p>
          `
          grid.appendChild(emptyEl)
        }
        emptyEl.style.display = ""
      } else if (emptyEl) {
        emptyEl.style.display = "none"
      }

      // Update status indicator
      if (this.hasStatusIndicatorTarget) {
        this.statusIndicatorTarget.textContent = "Updated just now"
        this.statusIndicatorTarget.className = "text-xs text-slate-500"
      }

      // Update health dot
      const healthDot = document.getElementById("health-dot")
      if (healthDot) healthDot.className = "inline-block w-2 h-2 rounded-full bg-emerald-500"
    } catch (e) {
      // Show connection error on status indicator
      if (this.hasStatusIndicatorTarget) {
        this.statusIndicatorTarget.textContent = "Connection lost"
        this.statusIndicatorTarget.className = "text-xs text-red-500"
      }

      // Update health dot
      const healthDot = document.getElementById("health-dot")
      if (healthDot) healthDot.className = "inline-block w-2 h-2 rounded-full bg-red-500 status-dot-pulse"
    }
  }

  matchesFilter(exec, status, query) {
    // Status filter
    if (status !== "all" && exec.status !== status) return false

    // Search filter
    if (query) {
      const searchable = [exec.id, exec.project, exec.command, exec.status].filter(Boolean).join(" ").toLowerCase()
      if (!searchable.includes(query)) return false
    }

    return true
  }

  buildCardHtml(exec) {
    const csrf = document.querySelector('meta[name=csrf-token]')?.content || ''
    const id = exec.id
    const status = exec.status || "unknown"
    const command = exec.command || "—"
    const project = exec.project || "—"
    const elapsed = exec.elapsed_time || "—"
    const activeNode = exec.active_node || null

    // Status display values
    const statusColors = {
      running: "bg-emerald-500",
      completed: "bg-emerald-500",
      failed: "bg-red-500",
      awaiting_input: "bg-violet-500",
      pending: "bg-amber-500",
      cancelled: "bg-slate-500",
      error: "bg-red-500"
    }
    const dotColor = statusColors[status] || "bg-gray-500"

    const badgeColors = {
      running: "bg-emerald-500/10 text-emerald-400",
      completed: "bg-emerald-500/10 text-emerald-400",
      failed: "bg-red-500/10 text-red-400",
      awaiting_input: "bg-violet-500/10 text-violet-400",
      pending: "bg-amber-500/10 text-amber-400",
      cancelled: "bg-slate-500/10 text-slate-400",
      error: "bg-red-500/10 text-red-400"
    }
    const badgeColor = badgeColors[status] || "bg-gray-500/10 text-gray-400"

    const labels = {
      running: "Running", completed: "Completed", failed: "Failed",
      awaiting_input: "Awaiting Input", pending: "Pending",
      cancelled: "Cancelled", error: "Error"
    }
    const label = labels[status] || status

    const isRunning = status === "running"
    const isGate = status === "awaiting_input"
    const canCancel = status === "running" || status === "pending"

    return `<div class="execution-card bg-slate-900 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-all duration-150"
     data-controller="card"
     data-card-id-value="${id}"
     data-card-status-value="${status}"
     data-filter-target="card"
     data-project="${(project||'').toLowerCase()}"
     data-status="${status}"
     data-command="${(command||'').toLowerCase()}">

  <div class="flex items-start justify-between mb-3">
    <div class="flex items-center gap-2.5 min-w-0">
      <div class="relative flex-shrink-0">
        <span class="inline-block w-2.5 h-2.5 rounded-full ${dotColor}${isRunning ? ' status-dot-pulse' : ''}"></span>
      </div>
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="font-mono text-xs text-slate-400">#${id}</span>
          <span class="text-[10px] uppercase tracking-wider ${badgeColor} px-1.5 py-0.5 rounded-full font-semibold">${label}</span>
        </div>
        <div class="text-xs text-slate-500 mt-0.5 truncate max-w-[200px]" title="${project}">${project}</div>
      </div>
    </div>
    <div class="text-xs text-slate-500 whitespace-nowrap flex-shrink-0 ml-2">${elapsed}</div>
  </div>

  <div class="mb-3">
    <div class="flex items-center gap-2">
      <span class="text-xs font-medium text-slate-300 bg-slate-800 px-2 py-0.5 rounded">${command}</span>
    </div>
    ${activeNode ? `<div class="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
      <span class="text-slate-600">Node:</span>
      <span class="font-mono text-slate-400">${activeNode}</span>
    </div>` : ''}
  </div>

  <div class="card-actions flex items-center gap-2 pt-2 border-t border-slate-800/50">
    <a href="/executions/${id}/logs"
       class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
       title="View Logs" data-turbo-frame="_top">
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
      </svg>
      Logs
    </a>
    <a href="/executions/${id}"
       class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
       title="View Details">
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
      </svg>
      Details
    </a>
    <div class="flex-1"></div>
    ${isGate ? `
    <form action="/executions/${id}/approve" method="post" class="inline" data-turbo="false">
      <input type="hidden" name="_method" value="post">
      <input type="hidden" name="authenticity_token" value="${csrf}">
      <button type="submit" class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors">
        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
        </svg>
        Approve
      </button>
    </form>
    <button data-action="click->card#showReject" class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors">
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
      </svg>
      Reject
    </button>` : ''}
    ${canCancel ? `
    <button data-action="click->card#cancel"
            class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors">
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
      </svg>
      Cancel
    </button>` : ''}
  </div>

  ${isGate ? `
  <div data-card-target="rejectForm" class="hidden mt-2 pt-2 border-t border-slate-800/50">
    <form action="/executions/${id}/reject" method="post" class="flex gap-2" data-turbo="false">
      <input type="hidden" name="_method" value="post">
      <input type="hidden" name="authenticity_token" value="${csrf}">
      <input type="text" name="reason" placeholder="Rejection reason..." required maxlength="1000"
             class="flex-1 px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500/40"
             data-card-target="reasonInput">
      <input type="submit" value="Submit"
             class="px-3 py-1.5 rounded-md text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer">
      <button type="button" data-action="click->card#hideReject"
              class="px-2.5 py-1.5 rounded-md text-xs text-slate-500 hover:text-slate-400 transition-colors">Cancel</button>
    </form>
  </div>` : ''}
</div>`
  }

  updateStat(selector, value) {
    const el = document.querySelector(selector)
    if (el) el.textContent = value
  }

  // Gate Manager Modal
  openGateManager() {
    if (!this.hasGateModalTarget) return
    this.gateModalTarget.classList.remove("hidden")
    this.loadGates()
  }

  closeGateManager() {
    if (!this.hasGateModalTarget) return
    this.gateModalTarget.classList.add("hidden")
  }

  stopPropagation(event) {
    event.stopPropagation()
  }

  async loadGates() {
    if (!this.hasGateListTarget) return
    const csrf = document.querySelector('meta[name=csrf-token]')?.content || ''

    try {
      const response = await fetch(this.urlValue)
      if (!response.ok) return

      const executions = await response.json()
      const gates = executions.filter(e => e.status === "awaiting_input")

      if (gates.length === 0) {
        this.gateListTarget.innerHTML = `
          <div class="text-center py-8 text-slate-500">
            <p>No open gates. All agents are clear.</p>
          </div>
        `
        setTimeout(() => this.closeGateManager(), 1500)
        return
      }

      this.gateListTarget.innerHTML = gates.map(g => `
        <div class="bg-slate-800/50 border border-slate-700 rounded-lg p-4" data-gate-id="${g.id}">
          <div class="flex items-start justify-between mb-2">
            <div>
              <span class="font-mono text-xs text-slate-400">#${g.id}</span>
              <span class="text-xs text-slate-500 ml-2">${g.project || "—"}</span>
            </div>
            <span class="text-xs px-2 py-0.5 rounded-full bg-violet-500/10 text-violet-400 font-semibold uppercase tracking-wider">${g.command || "—"}</span>
          </div>
          <div class="flex items-center gap-2 mt-3">
            <form action="/executions/${g.id}/approve" method="post" class="inline" data-turbo="false">
              <input type="hidden" name="_method" value="post">
              <input type="hidden" name="authenticity_token" value="${csrf}">
              <button type="submit" class="px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors">✅ Approve</button>
            </form>
            <form action="/executions/${g.id}/reject" method="post" class="inline-flex items-center gap-2" data-turbo="false">
              <input type="hidden" name="_method" value="post">
              <input type="hidden" name="authenticity_token" value="${csrf}">
              <input type="text" name="reason" placeholder="Reason..." required
                     class="px-2 py-1.5 bg-slate-800 border border-slate-700 rounded text-xs text-slate-100 placeholder-slate-500 w-32">
              <button type="submit" class="px-3 py-1.5 rounded-md text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors">✕ Reject</button>
            </form>
          </div>
        </div>
      `).join("")
    } catch (e) {
      this.gateListTarget.innerHTML = `
        <div class="text-center py-8 text-red-400">
          <p>Failed to load gates. Check server connection.</p>
        </div>
      `
    }
  }
}
