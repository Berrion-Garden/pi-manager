// CardRenderer — builds execution card HTML from JSON data
export default class CardRenderer {
  // Status display values
  static statusColors = {
    running: "bg-emerald-500",
    completed: "bg-emerald-500",
    failed: "bg-red-500",
    awaiting_input: "bg-violet-500",
    pending: "bg-amber-500",
    cancelled: "bg-slate-500",
    error: "bg-red-500"
  }

  static badgeColors = {
    running: "bg-emerald-500/10 text-emerald-400",
    completed: "bg-emerald-500/10 text-emerald-400",
    failed: "bg-red-500/10 text-red-400",
    awaiting_input: "bg-violet-500/10 text-violet-400",
    pending: "bg-amber-500/10 text-amber-400",
    cancelled: "bg-slate-500/10 text-slate-400",
    error: "bg-red-500/10 text-red-400"
  }

  static labels = {
    running: "Running", completed: "Completed", failed: "Failed",
    awaiting_input: "Awaiting Input", pending: "Pending",
    cancelled: "Cancelled", error: "Error"
  }

  static buildCardHtml(exec) {
    const csrf = document.querySelector('meta[name=csrf-token]')?.content || ''
    const id = exec.id
    const status = exec.status || "unknown"
    const command = exec.command || "—"
    const project = exec.project || "—"
    const elapsed = exec.elapsed_time || "—"
    const activeNode = exec.active_node || null

    const dotColor = this.statusColors[status] || "bg-gray-500"
    const badgeColor = this.badgeColors[status] || "bg-gray-500/10 text-gray-400"
    const label = this.labels[status] || status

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
      <button type="submit" data-action="click->card#approve" class="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors">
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
    <form action="/executions/${id}/reject" method="post" class="flex gap-2" data-turbo="false" data-action="submit->card#reject">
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
}
