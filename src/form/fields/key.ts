import {TypeSwitch, escapeText, initFloatingLabels} from "fwtoolkit"
import {getBibOptionTitle} from "../strings.js"
import {LiteralFieldForm} from "./literal.js"
import type {BibFieldType} from "../../types/biblio.js"

let keyFieldInstance = 0

export class KeyFieldForm {
    currentValue: Record<string, unknown>
    dom: HTMLElement
    fieldType: BibFieldType | undefined
    placeHolder: string | false
    predefined: boolean
    typeSwitch: TypeSwitch | null = null
    contentEl: HTMLElement | null = null
    fields: Record<string, LiteralFieldForm> = {}
    private instanceId = ++keyFieldInstance
    private formAbort: AbortController | null = null

    constructor(
        dom: HTMLElement,
        initialValue: unknown,
        placeHolder: string | false = false,
        fieldType: BibFieldType | undefined = undefined
    ) {
        this.currentValue = {}
        this.dom = dom
        this.fieldType = fieldType
        this.placeHolder = placeHolder
        // We set the mode based on the type of value
        if (this.fieldType?.strict) {
            // Strict fields (e.g. langid) only allow values from the predefined
            // list — never custom free text.
            this.predefined = true
            this.currentValue["predefined"] =
                typeof initialValue === "object" ? undefined : initialValue
        } else if (typeof initialValue === "object" && initialValue !== null) {
            this.predefined = false
            this.currentValue["custom"] = initialValue
        } else {
            this.predefined = true
            this.currentValue["predefined"] = initialValue
        }
    }

    private get fieldLabel(): string {
        if (typeof this.placeHolder === "string" && this.placeHolder) {
            return this.placeHolder
        }
        return this.predefined ? gettext("From list") : gettext("Custom")
    }

    private get container(): HTMLElement {
        return this.contentEl || this.dom
    }

    init(): void {
        // Strict fields only allow the predefined list, so don't render a
        // switcher at all (avoids looking like a broken slider).
        if (!this.fieldType?.strict) {
            this.typeSwitch = new TypeSwitch({
                dom: this.dom,
                variant: "icon",
                label1: gettext("From list"),
                label2: gettext("Custom"),
                icon1: "fa-solid fa-list",
                icon2: "fa-solid fa-pen",
                initialMode: this.predefined ? 1 : 2,
                beforeChange: () => {
                    const formValue = this.value
                    if (formValue) {
                        if (this.predefined) {
                            this.currentValue["predefined"] = formValue
                        } else {
                            this.currentValue["custom"] = formValue
                        }
                    }
                },
                onChange: mode => {
                    this.predefined = mode === 1
                    this.drawForm()
                }
            })
            this.contentEl = this.typeSwitch.innerElement
        } else {
            this.predefined = true
            this.contentEl = this.dom
        }
        this.drawForm()
    }

    drawForm(): void {
        this.formAbort?.abort()
        this.formAbort = new AbortController()
        Object.values(this.fields).forEach(field => field.destroy?.())
        this.fields = {}
        if (this.fieldType?.strict || this.predefined) {
            this.predefined = true
            this.drawSelectionListForm()
        } else {
            this.drawCustomInputForm()
        }
        initFloatingLabels(this.dom)
    }

    drawSelectionListForm(): void {
        const selectId = `bib-key-select-${this.instanceId}`
        const labelText = escapeText(this.fieldLabel)
        this.container.innerHTML = `
            <div class="bib-key-select-row">
                <div class="bib-subfield bib-select-field key-selection-field fw-floating-field">
                    <label for="${selectId}">${labelText}</label>
                    <div class="bib-select-wrap">
                        <select id="${selectId}" class="key-selection"><option value=""></option></select>
                        <div class="fw-select-arrow fa fa-caret-down" aria-hidden="true"></div>
                    </div>
                </div>
            </div>
        `
        const selectEl = this.container.querySelector(
            ".key-selection"
        ) as HTMLSelectElement
        const options = this.fieldType?.options
        if (Array.isArray(options)) {
            options.forEach(option => {
                selectEl.insertAdjacentHTML(
                    "beforeend",
                    `<option value="${escapeText(String(option))}">${escapeText(
                        String(getBibOptionTitle(String(option)))
                    )}</option>`
                )
            })
        } else if (options) {
            Object.keys(options).forEach(option => {
                selectEl.insertAdjacentHTML(
                    "beforeend",
                    `<option value="${escapeText(option)}">${escapeText(
                        String(getBibOptionTitle(option))
                    )}</option>`
                )
            })
        }

        if (this.currentValue["predefined"]) {
            selectEl.value = String(this.currentValue["predefined"])
        }
        selectEl.addEventListener(
            "change",
            () => {
                this.currentValue["predefined"] = selectEl.value
            },
            {signal: this.formAbort?.signal}
        )
    }

    drawCustomInputForm(): void {
        const inputId = `bib-key-custom-${this.instanceId}`
        this.container.innerHTML = `
            <div class="bib-key-custom-row">
                <div class="bib-subfield bib-key-custom-field fw-floating-field">
                    <label for="${inputId}">${escapeText(this.fieldLabel)}</label>
                    <div class="bib-subfield-content custom-input"></div>
                </div>
            </div>
        `
        const mount = this.container.querySelector(
            ".custom-input"
        ) as HTMLElement
        const field = new LiteralFieldForm(
            mount,
            this.currentValue["custom"] as Record<string, unknown>[],
            false
        )
        field.init()
        const pm = mount.querySelector(".ProseMirror") as HTMLElement | null
        if (pm) {
            pm.id = inputId
        }
        this.fields["custom"] = field
    }

    get value(): string | Record<string, unknown>[] | false {
        if (this.predefined) {
            const selectEl = this.container.querySelector(
                ".key-selection"
            ) as HTMLSelectElement
            const selectionValue =
                selectEl.options[selectEl.selectedIndex]?.value ?? ""
            if (selectionValue === "") {
                return false
            } else {
                return selectionValue
            }
        } else {
            if (!this.fields.custom || !this.fields.custom.value) {
                return false
            }
            return this.fields.custom.value
        }
    }

    check(): boolean {
        return true
    }

    destroy(): void {
        this.formAbort?.abort()
        Object.values(this.fields).forEach(field => field.destroy?.())
        this.fields = {}
        this.typeSwitch?.destroy()
        this.typeSwitch = null
        this.contentEl = null
    }
}
