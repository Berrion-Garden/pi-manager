import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["grid", "refreshIcon"]

  connect() {
    this.startPolling()
  }

  disconnect() {
    this.stopPolling()
  }

  refresh() {
    this.refreshIconTarget.classList.add("animate-spin")
    fetch("/extensions", {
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

  startPolling() {
    this._timer = setInterval(() => this.refresh(), 30000)
  }

  stopPolling() {
    if (this._timer) {
      clearInterval(this._timer)
      this._timer = null
    }
  }
}
