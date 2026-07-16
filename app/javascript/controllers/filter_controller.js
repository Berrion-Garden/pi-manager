import { Controller } from "@hotwired/stimulus"

// Filter Controller — client-side filtering by status and search text
export default class extends Controller {
  static targets = ["search", "statusFilter", "card", "grid"]

  connect() {
    // Initialize with all cards visible
    this.activeStatus = "all"

    // Re-apply filters when fleet controller refreshes the card grid
    this._onCardsUpdated = () => {
      this.applyFilters(this.searchTarget.value.toLowerCase().trim(), this.activeStatus)
    }
    document.addEventListener('cards:updated', this._onCardsUpdated)
  }

  disconnect() {
    if (this._onCardsUpdated) {
      document.removeEventListener('cards:updated', this._onCardsUpdated)
    }
  }

  search() {
    const query = this.searchTarget.value.toLowerCase().trim()
    this.applyFilters(query, this.activeStatus)
  }

  toggleStatus(event) {
    const button = event.currentTarget
    const status = button.dataset.status

    // Update active state on buttons
    this.statusFilterTargets.forEach(btn => {
      btn.classList.toggle("active", btn === button)
    })

    this.activeStatus = status
    this.applyFilters(this.searchTarget.value.toLowerCase().trim(), status)
  }

  applyFilters(query, status) {
    let visibleCount = 0
    let totalCount = 0

    this.cardTargets.forEach(card => {
      totalCount++
      let visible = true

      // Filter by status
      if (status !== "all" && card.dataset.status !== status) {
        visible = false
      }

      // Filter by search text
      if (visible && query) {
        const searchable = [
          card.dataset.id,
          card.dataset.project,
          card.dataset.command,
          card.dataset.status
        ].filter(Boolean).join(" ").toLowerCase()

        if (!searchable.includes(query)) {
          visible = false
        }
      }

      card.style.display = visible ? "" : "none"
      if (visible) visibleCount++
    })

    // Show/hide empty state
    let emptyState = this.element.querySelector(".empty-filter-state")
    if (visibleCount === 0 && totalCount > 0) {
      if (!emptyState) {
        emptyState = document.createElement("div")
        emptyState.className = "empty-filter-state col-span-full text-center py-16"
        emptyState.innerHTML = `
          <div class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-800 mb-3">
            <svg class="w-6 h-6 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
            </svg>
          </div>
          <p class="text-slate-400 text-sm">No executions match your filters.</p>
          <p class="text-slate-500 text-xs mt-1">Try adjusting your search or status filter.</p>
        `
        this.gridTarget.appendChild(emptyState)
      }
      emptyState.style.display = ""
    } else if (emptyState) {
      emptyState.style.display = "none"
    }
  }
}
