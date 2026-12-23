import {TypeSwitch, escapeText, initFloatingLabels} from "fwtoolkit"
import {LiteralFieldForm} from "./literal.js"
import type {NodeArray, RangeArray} from "../../types/biblio.js"

let rangeFieldInstance = 0

// There are only range lists, no range fields in the data format. The separation
// between RangeFieldForm and RangeListForm is for keeping consistency with other fields
// and lists.

export class RangeFieldForm {
    currentValue: NodeArray[]
    dom: HTMLElement
    placeHolder: string | false
    range: boolean
    typeSwitch: TypeSwitch | null = null
    fields: Record<string, LiteralFieldForm> = {}
    private instanceId = ++rangeFieldInstance
    private formAbort: AbortController | null = null

    constructor(
        dom: HTMLElement,
        initialValue: NodeArray[] = [[]],
        placeHolder: string | false = false
    ) {
        this.currentValue = (initialValue || []).slice()
        this.dom = dom
        this.placeHolder = placeHolder
        // We set the mode based on whether there is one or two initial values.
        if (initialValue.length > 1) {
            this.range = true
        } else {
            this.range = false
        }
    }

    private get fieldLabel(): string {
        return typeof this.placeHolder === "string" && this.placeHolder
            ? this.placeHolder
            : gettext("Single value")
    }

    init(): void {
        this.typeSwitch = new TypeSwitch({
            dom: this.dom,
            variant: "icon",
            label1: gettext("Single value"),
            label2: gettext("Range"),
            icon1: "fa-solid fa-1",
            icon2: "fa-solid fa-arrows-left-right",
            initialMode: this.range ? 2 : 1,
            beforeChange: () => {
                this.captureCurrent()
            },
            onChange: mode => {
                this.range = mode === 2
                this.drawForm()
            }
        })
        this.drawForm()
    }

    private captureCurrent(): void {
        if (!this.typeSwitch) {
            return
        }
        if (this.range) {
            const fromVal = this.fields.from?.value as NodeArray | false
            const toVal = this.fields.to?.value as NodeArray | false
            if (fromVal) {
                this.currentValue[0] = fromVal
            }
            if (toVal) {
                this.currentValue[1] = toVal
            }
        } else if (this.fields.single) {
            const singleVal = this.fields.single.value as NodeArray | false
            if (singleVal) {
                this.currentValue[0] = singleVal
            }
        }
    }

    drawForm(): void {
        this.formAbort?.abort()
        this.formAbort = new AbortController()
        Object.values(this.fields).forEach(field => field.destroy?.())
        this.fields = {}
        if (this.range) {
            this.drawRangeForm()
        } else {
            this.drawSingleValueForm()
        }
        initFloatingLabels(this.dom)
    }

    private mountLiteral(
        key: string,
        selector: string,
        initial: NodeArray | undefined,
        inputId: string
    ): void {
        const mount = this.typeSwitch!.innerElement.querySelector(
            selector
        ) as HTMLElement
        const field = new LiteralFieldForm(
            mount,
            (initial || []) as unknown as Record<string, unknown>[],
            false
        )
        field.init()
        const pm = mount.querySelector(".ProseMirror") as HTMLElement | null
        if (pm) {
            pm.id = inputId
        }
        this.fields[key] = field
    }

    drawSingleValueForm(): void {
        const inputId = `bib-range-single-${this.instanceId}`
        this.typeSwitch!.innerElement.innerHTML = `
            <div class="bib-range-single-row">
                <div class="bib-subfield single-value fw-floating-field">
                    <label for="${inputId}">${escapeText(this.fieldLabel)}</label>
                    <div class="bib-subfield-content"></div>
                </div>
            </div>
        `
        this.mountLiteral(
            "single",
            ".single-value .bib-subfield-content",
            this.currentValue[0],
            inputId
        )
    }

    drawRangeForm(): void {
        const fromId = `bib-range-from-${this.instanceId}`
        const toId = `bib-range-to-${this.instanceId}`
        this.typeSwitch!.innerElement.innerHTML = `
            <div class="bib-range-fields">
                <div class="bib-subfield range-from fw-floating-field">
                    <label for="${fromId}">${escapeText(gettext("From"))}</label>
                    <div class="bib-subfield-content"></div>
                </div>
                <div class="bib-subfield range-to fw-floating-field">
                    <label for="${toId}">${escapeText(gettext("To"))}</label>
                    <div class="bib-subfield-content"></div>
                </div>
            </div>
        `
        this.mountLiteral(
            "from",
            ".range-from .bib-subfield-content",
            this.currentValue[0],
            fromId
        )
        this.mountLiteral(
            "to",
            ".range-to .bib-subfield-content",
            this.currentValue[1],
            toId
        )
    }

    get value(): RangeArray | false {
        if (this.range) {
            const fromValue = this.fields.from?.value as NodeArray | false
            const toValue = this.fields.to?.value as NodeArray | false
            if (!fromValue && !toValue) {
                return false
            }
            return [
                fromValue
                    ? fromValue
                    : ([{type: "text", text: ""}] as NodeArray),
                toValue
                    ? toValue
                    : ([{type: "text", text: ""}] as NodeArray)
            ]
        } else {
            const singleValue = this.fields.single?.value as NodeArray | false
            if (!singleValue) {
                return false
            }
            return [singleValue]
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
    }
}
