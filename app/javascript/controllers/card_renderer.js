// CardRenderer — builds execution card HTML from JSON data
// CSRF token: read once at module level (safe — DOM is ready by import time)
const CSRF_TOKEN = document.querySelector('meta[name=csrf-token]')?.content || ''

export default class CardRenderer {
  // Pre-defined CSS class names for status dots (safelisted in application.css)
  static dotColors = {
    running: "dot-running",
    completed: "dot-completed",
    failed: "dot-failed",
    awaiting_input: "dot-awaiting",
    pending: "dot-pending",
    cancelled: "dot-cancelled",
    error: "dot-error"
  }

  // Pre-defined CSS class names for status badges (safelisted in application.css)
  static badgeColors = {
    running: "badge-running",
    completed: "badge-completed",
    failed: "badge-failed",
    awaiting_input: "badge-awaiting",
    pending: "badge-pending",
    cancelled: "badge-cancelled",
    error: "badge-error"
  }

  static labels = {
    running: "Running", completed: "Completed", failed: "Failed",
    awaiting_input: "Awaiting Input", pending: "Pending",
    cancelled: "Cancelled", error: "Error"
  }

  static buildCardHtml(exec) {
    const id = exec.id
    const status = exec.status || "unknown"
    const command = exec.command || "—"
    const project = exec.project || "—"
    const elapsed = exec.elapsed_time || "—"
    const activeNode = exec.active_node || null

    const dotColor = this.dotColors[status] || "dot-unknown"
    const badgeColor = this.badgeColors[status] || "badge-unknown"
    const label = this.labels[status] || status

    const isRunning = status === "running"
    const isGate = status === "awaiting_input"
    const canCancel = status === "running" || status === "pending" || status === "awaiting_input"

    // Build structure via <template> — safe: no user data in the template string
    const template = document.createElement('template')
    template.innerHTML = `<div class="execution-card bg-slate-900 border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-all duration-150"
     data-controller="card"
     data-card-id-value=""
     data-filter-target="card"
     data-project=""
     data-command="">

  <div class="flex items-start justify-between mb-3">
    <div class="flex items-center gap-2.5 min-w-0">
      <div class="relative flex-shrink-0">
        <span class="inline-block w-2.5 h-2.5 rounded-full ${dotColor}${isRunning ? ' status-dot-pulse' : ''}"></span>
      </div>
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <span class="card-renderer-id font-mono text-xs text-slate-400"></span>
          <span class="text-[10px] uppercase tracking-wider ${badgeColor} px-1.5 py-0.5 rounded-full font-semibold"></span>
        </div>
        <div class="card-renderer-project text-xs text-slate-500 mt-0.5 truncate max-w-[200px]"></div>
      </div>
    </div>
    <div class="card-renderer-elapsed text-xs text-slate-500 whitespace-nowrap flex-shrink-0 ml-2"></div>
  </div>

  <div class="mb-3">
    <div class="flex items-center gap-2">
      <span class="card-renderer-command text-xs font-medium text-slate-300 bg-slate-800 px-2 py-0.5 rounded"></span>
    </div>
    ${activeNode ? `<div class="card-renderer-node-row text-xs text-slate-500 mt-1 flex items-center gap-1.5">
      <span class="text-slate-600">Node:</span>
      <span class="card-renderer-active-node font-mono text-slate-400"></span>
    </div>` : ''}
  </div>

  <div class="card-actions flex items-center gap-2 pt-2 border-t border-slate-800/50">
    <a class="card-renderer-logs-link flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
       title="View Logs" data-turbo-frame="_top">
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
      </svg>
      Logs
    </a>
    <a class="card-renderer-details-link flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
       title="View Details">
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
      </svg>
      Details
    </a>
    <div class="flex-1"></div>
    ${isGate ? `
    <form class="card-renderer-approve-form inline" method="post" data-turbo="false">
      <input type="hidden" name="authenticity_token" value="${CSRF_TOKEN}">
      <button type="submit" data-card-target="approveBtn" data-action="click->card#approve" class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors">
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
            data-card-target="cancelBtn"
            class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors">
      <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
      </svg>
      Cancel
    </button>` : ''}
  </div>

  ${isGate ? `
  <div data-card-target="rejectForm" class="hidden mt-2 pt-2 border-t border-slate-800/50">
    <form class="card-renderer-reject-form flex gap-2" method="post" data-turbo="false" data-action="submit->card#reject">
      <input type="hidden" name="authenticity_token" value="${CSRF_TOKEN}">
      <input type="text" name="reason" placeholder="Rejection reason..." required maxlength="500"
             class="flex-1 px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-md text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-red-500/40"
             data-card-target="reasonInput">
      <input type="submit" value="Submit"
             class="px-3 py-1.5 rounded-md text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer">
      <button type="button" data-action="click->card#hideReject"
              class="px-2.5 py-1.5 rounded-md text-xs text-slate-500 hover:text-slate-400 transition-colors">Cancel</button>
    </form>
  </div>` : ''}
</div>`

    // --- Extract the card element from the template ---
    const card = template.content.firstElementChild

    // --- Set data attributes (safe: .dataset escapes values) ---
    card.dataset.cardIdValue = id
    card.dataset.project = (project || '').toLowerCase()
    card.dataset.command = (command || '').toLowerCase()
    card.dataset.cardStatusValue = status
    card.dataset.status = status

    // --- Set display text via textContent (safe: no HTML parsing) ---
    card.querySelector('.card-renderer-id').textContent = `#${id}`

    const badgeEl = card.querySelector(`.${badgeColor}`)
    if (badgeEl) badgeEl.textContent = label

    const projectEl = card.querySelector('.card-renderer-project')
    projectEl.textContent = project
    projectEl.title = project

    card.querySelector('.card-renderer-elapsed').textContent = elapsed
    card.querySelector('.card-renderer-command').textContent = command

    // --- Set link hrefs (safe: property assignment escapes) ---
    card.querySelector('.card-renderer-logs-link').href = `/executions/${id}/logs`
    card.querySelector('.card-renderer-details-link').href = `/executions/${id}`

    // --- Set form actions (safe: property assignment escapes) ---
    if (isGate) {
      const approveForm = card.querySelector('.card-renderer-approve-form')
      if (approveForm) approveForm.action = `/executions/${id}/approve`

      const rejectForm = card.querySelector('.card-renderer-reject-form')
      if (rejectForm) rejectForm.action = `/executions/${id}/reject`
    }

    // --- Set active node text if present ---
    if (activeNode) {
      const nodeEl = card.querySelector('.card-renderer-active-node')
      if (nodeEl) nodeEl.textContent = activeNode
    }

    return card.outerHTML
  }
}
