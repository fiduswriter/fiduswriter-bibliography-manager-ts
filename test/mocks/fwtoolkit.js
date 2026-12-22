export class Dialog {}
export class Datatable {}
export const get = () => {}
export const post = () => {}
export const baseBodyTemplate = () => ""
export const FeedbackTab = class {}
export const SiteMenu = class {}
export const escapeText = (s) => s
export const shortFileTitle = (s) => s
export const gettext = (s) => s
export const localizeDate = () => ""
export const addDropdown = () => {}
export const whenReady = () => Promise.resolve()

export const isSafeLinkHref = href => {
    if (typeof href !== "string") {
        return false
    }
    const trimmed = href.trim()
    if (!trimmed) {
        return false
    }
    if (trimmed.startsWith("#")) {
        return true
    }
    try {
        const url = new URL(trimmed, "http://localhost")
        return ["http:", "https:"].includes(url.protocol)
    } catch {
        return false
    }
}

// Minimal but faithful TypeSwitch mock: supports legacy text variant and the
// icon variant (`variant: "icon"`), mode switching, disabled state and cleanup.
export class TypeSwitch {
    constructor(options) {
        this.options = options
        this.dom = options.dom
        this.currentMode = options.initialMode || 1
        this.innerElement = document.createElement("div")
        this.innerElement.className = "fw-type-switch-input-inner"
        const iconVariant = options.variant === "icon"
        this.wrapper = document.createElement("div")
        this.wrapper.className =
            "fw-type-switch-input-wrapper" +
            (iconVariant ? " fw-type-switch-icon-wrapper" : "")
        this.switcher = document.createElement("button")
        this.switcher.type = "button"
        this.switcher.className = iconVariant
            ? `fw-type-switch fw-type-switch--icon fw-value${this.currentMode}`
            : `fw-type-switch fw-value${this.currentMode}`
        if (options.disabled) {
            this.switcher.classList.add("fw-disabled")
            this.switcher.setAttribute("aria-disabled", "true")
        }
        if (iconVariant) {
            const thumb = document.createElement("span")
            thumb.className = "fw-icon-switch-thumb"
            const icon = document.createElement("i")
            thumb.appendChild(icon)
            this.switcher.appendChild(thumb)
            this.switcher.setAttribute("aria-label", this.tooltipText())
        } else {
            this.switcher.innerHTML = `<span class="fw-type-switch-label">${options.label1}</span><span class="fw-type-switch-label">${options.label2}</span>`
        }
        this.switcher.addEventListener("click", () => {
            if (!this.options.disabled) {
                this.switchMode()
            }
        })
        this.wrapper.appendChild(this.switcher)
        this.wrapper.appendChild(this.innerElement)
        this.dom.innerHTML = ""
        this.dom.appendChild(this.wrapper)
        this.updateView(false)
        this.renderInitial()
    }

    tooltipText() {
        return this.currentMode === 1
            ? (this.options.tooltip1 ?? this.options.label1)
            : (this.options.tooltip2 ?? this.options.label2)
    }

    renderInitial() {
        const render =
            this.currentMode === 1
                ? this.options.render1
                : this.options.render2
        if (render) {
            const content = render()
            if (typeof content === "string") {
                this.innerElement.innerHTML = content
            } else if (content) {
                this.innerElement.innerHTML = ""
                this.innerElement.appendChild(content)
            }
        }
    }

    updateView(notify) {
        this.switcher.classList.toggle("fw-value1", this.currentMode === 1)
        this.switcher.classList.toggle("fw-value2", this.currentMode === 2)
        const icon = this.switcher.querySelector(".fw-icon-switch-thumb i")
        if (icon) {
            icon.className =
                this.currentMode === 1
                    ? this.options.icon1 || ""
                    : this.options.icon2 || ""
        }
        if (this.options.variant === "icon") {
            this.switcher.setAttribute("aria-label", this.tooltipText())
        }
        if (notify && this.options.onChange) {
            this.options.onChange(this.currentMode)
        }
    }

    get mode() {
        return this.currentMode
    }

    set mode(value) {
        if (value !== this.currentMode) {
            this.options.beforeChange?.(value)
            this.currentMode = value
            this.updateView(true)
        }
    }

    switchMode() {
        if (this.options.disabled) {
            return
        }
        this.mode = this.currentMode === 1 ? 2 : 1
    }

    destroy() {}
}

export const initFloatingLabels = root => {
    if (!root) return
    root.querySelectorAll(".fw-floating-field").forEach(field => {
        const control = field.querySelector(
            "input:not([type='checkbox']):not([type='radio']), textarea, select, [contenteditable='true']"
        )
        if (!control) return
        const value =
            "value" in control ? control.value : control.textContent || ""
        field.classList.toggle("fw-filled", value.length > 0)
    })
}
