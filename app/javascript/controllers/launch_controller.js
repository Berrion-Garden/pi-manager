import { Controller } from "@hotwired/stimulus"

// Launch Controller — handles new task form submission
export default class extends Controller {
  static targets = ["form", "command", "instance", "prompt", "submitBtn", "error", "directory"]

  connect() {
    // Validate form on input changes
    this.validate()
  }

  validate() {
    const valid = this.commandTarget.value &&
                  this.instanceTarget.value &&
                  this.promptTarget.value.trim().length > 0

    this.submitBtnTarget.disabled = !valid
  }

  async submit(event) {
    event.preventDefault()

    const form = event.target
    const data = new FormData(form)

    // Validate
    if (!data.get("command") || !data.get("pi_instance_id") || !data.get("prompt")?.trim()) {
      this.showError("Please fill in all fields.")
      return
    }

    this.submitBtnTarget.disabled = true
    this.submitBtnTarget.value = "Launching..."
    this.hideError()

    // Set directory from selected instance option
    const selectedOption = this.instanceTarget.options[this.instanceTarget.selectedIndex]
    const directory = selectedOption?.dataset?.directory || ""
    if (this.hasDirectoryTarget && directory) {
      this.directoryTarget.value = directory
    }

    // Re-read FormData after setting directory
    const updatedData = new FormData(form)

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: {
          "X-CSRF-Token": document.querySelector('meta[name=csrf-token]')?.content || "",
          "Accept": "application/json"
        },
        body: updatedData
      })

      if (response.redirected) {
        // Success — follow redirect to execution detail
        window.location.href = response.url
        return
      }

      const result = await response.json()
      if (result.error) {
        this.showError(result.error)
        this.submitBtnTarget.disabled = false
        this.submitBtnTarget.value = "Launch Task"
      } else if (result.id) {
        // Redirect to the new execution
        window.location.href = `/executions/${result.id}`
      }
    } catch (e) {
      this.showError("Network error. Check server connection.")
      this.submitBtnTarget.disabled = false
      this.submitBtnTarget.value = "Launch Task"
    }
  }

  showError(message) {
    if (this.hasErrorTarget) {
      this.errorTarget.textContent = message
      this.errorTarget.classList.remove("hidden")
    }
  }

  hideError() {
    if (this.hasErrorTarget) {
      this.errorTarget.classList.add("hidden")
    }
  }
}
