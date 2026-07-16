import { Controller } from "@hotwired/stimulus"

export default class extends Controller {
  static targets = ["form", "input", "submit", "message"]

  validateInput() {
    const hasValue = this.inputTarget.value.trim().length > 0
    this.submitTarget.disabled = !hasValue
  }

  submit(event) {
    const source = this.inputTarget.value.trim()
    if (!source) {
      event.preventDefault()
      this.showMessage("Extension source is required", "text-amber-400")
      return
    }
    this.submitTarget.disabled = true
    this.submitTarget.value = "Installing..."
    this.hideMessage()
  }

  showMessage(text, className = "text-slate-400") {
    this.messageTarget.textContent = text
    this.messageTarget.className = `mt-2 text-xs ${className}`
    this.messageTarget.classList.remove("hidden")
  }

  hideMessage() {
    this.messageTarget.classList.add("hidden")
  }
}
