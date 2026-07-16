import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["grid", "refreshIcon", "count", "flashes"]
  static values = { pollInterval: { type: Number, default: 30000 } }

  connect() {
    this.startPolling()
    this.fetchStatus()
  }

  disconnect() {
    this.stopPolling()
  }

  refresh() {
    this.refreshIconTarget.classList.add("animate-spin")
    fetch(this.element.dataset.extensionsPath || "/extensions", {
      headers: { "Accept": "text/html" }
    })
      .then(r => r.text())
      .then(html => {
        const parser = new DOMParser()
        const doc = parser.parseFromString(html, "text/html")
        const newGrid = doc.querySelector('[data-extensions-target="grid"]')
        if (newGrid) {
          this.gridTarget.innerHTML = newGrid.innerHTML
        }
        // Update flash messages
        const newFlash = doc.querySelector('[data-extensions-target="flashes"]')
        if (newFlash) {
          const oldFlash = document.querySelector('[data-extensions-target="flashes"]')
          if (oldFlash) oldFlash.replaceWith(newFlash)
        }
      })
      .finally(() => {
        this.refreshIconTarget.classList.remove("animate-spin")
      })
  }

  fetchStatus() {
    fetch(this.element.dataset.piStatusPath || "/pi_status")
      .then(r => r.json())
      .then(data => {
        if (this.hasCountTarget && data.extension_count !== undefined) {
          this.countTarget.textContent = data.extension_count
        }
      })
      .catch(err => console.warn("Status fetch failed:", err))
  }

  startPolling() {
    this._timer = setInterval(() => {
      this.refresh()
      this.fetchStatus()
    }, this.pollIntervalValue)
  }

  stopPolling() {
    if (this._timer) {
      clearInterval(this._timer)
      this._timer = null
    }
  }
}
