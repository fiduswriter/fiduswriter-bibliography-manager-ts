import {TypeSwitch, escapeText, initFloatingLabels} from "fwtoolkit"
import {LiteralFieldForm} from "./literal.js"
import type {NameDictObject, NodeArray} from "../../types/biblio.js"

let nameFieldInstance = 0

// There are only name lists, no name fields in the data format. The separation
// between NameFieldForm and NameListForm is for keeping consistency with other fields
// and lists.

export class NameFieldForm {
    currentValue: NameDictObject
    dom: HTMLElement
    realPerson: boolean
    typeSwitch!: TypeSwitch
    fields: Record<string, LiteralFieldForm> = {}
    private instanceId = ++nameFieldInstance
    private formAbort: AbortController | null = null

    constructor(
        dom: HTMLElement,
        initialValue: NameDictObject = {
            given: [],
            family: [],
            prefix: [],
            suffix: [],
            useprefix: false
        }
    ) {
        this.currentValue = initialValue || {}
        this.dom = dom
        // We set the mode based on whether there is a non-empty literal name.
        // (`literal: []` is still a person entry, not an organization.)
        this.realPerson = !(
            this.currentValue.literal &&
            this.currentValue.literal.length > 0
        )
    }

    init(): void {
        this.typeSwitch = new TypeSwitch({
            dom: this.dom,
            variant: "icon",
            label1: gettext("Person"),
            label2: gettext("Organization"),
            icon1: "fa-regular fa-user",
            icon2: "fa-regular fa-building",
            initialMode: this.realPerson ? 1 : 2,
            beforeChange: () => {
                const formValue = this.value
                if (formValue) {
                    Object.assign(this.currentValue, formValue)
                }
            },
            onChange: mode => {
                this.realPerson = mode === 1
                this.drawForm()
            }
        })
        this.drawForm()
    }

    drawForm(): void {
        this.formAbort?.abort()
        this.formAbort = new AbortController()
        Object.values(this.fields).forEach(field => field.destroy?.())
        this.fields = {}
        if (this.realPerson) {
            this.drawPersonForm()
        } else {
            this.drawOrganizationForm()
        }
        initFloatingLabels(this.dom)
    }

    private mountLiteral(
        key: string,
        selector: string,
        initial: NodeArray | undefined,
        inputId?: string
    ): void {
        const mount = this.typeSwitch.innerElement.querySelector(
            selector
        ) as HTMLElement
        const field = new LiteralFieldForm(
            mount,
            (initial || []) as unknown as Record<string, unknown>[],
            false
        )
        field.init()
        if (inputId) {
            const pm = mount.querySelector(".ProseMirror") as HTMLElement | null
            if (pm) {
                pm.id = inputId
            }
        }
        this.fields[key] = field
    }

    drawPersonForm(): void {
        const idBase = `bib-name-${this.instanceId}`
        const useprefixId = `${idBase}-useprefix`
        this.typeSwitch.innerElement.innerHTML = `
            <div class="bib-name-person-fields">
                <div class="bib-subfield bib-subfield-given given fw-floating-field">
                    <label for="${idBase}-given">${escapeText(
                        gettext("First name")
                    )}</label>
                    <div class="bib-subfield-content"></div>
                </div>
                <div class="bib-subfield bib-subfield-prefix prefix fw-floating-field">
                    <label for="${idBase}-prefix">${escapeText(
                        gettext("Prefix")
                    )}</label>
                    <div class="bib-subfield-content"></div>
                </div>
                <div class="bib-subfield bib-subfield-family family fw-floating-field">
                    <label for="${idBase}-family">${escapeText(
                        gettext("Last name")
                    )}</label>
                    <div class="bib-subfield-content"></div>
                </div>
                <div class="bib-subfield bib-subfield-suffix suffix fw-floating-field">
                    <label for="${idBase}-suffix">${escapeText(
                        gettext("Suffix")
                    )}</label>
                    <div class="bib-subfield-content"></div>
                </div>
                <div class="bib-name-useprefix">
                    <input type="checkbox" class="useprefix" id="${useprefixId}" ${
                        this.currentValue.useprefix ? "checked" : ""
                    }>
                    <label for="${useprefixId}">${escapeText(
                        gettext("Prefix used")
                    )}</label>
                </div>
            </div>
        `
        this.mountLiteral(
            "given",
            ".bib-subfield-given .bib-subfield-content",
            this.currentValue.given,
            `${idBase}-given`
        )
        this.mountLiteral(
            "prefix",
            ".bib-subfield-prefix .bib-subfield-content",
            this.currentValue.prefix,
            `${idBase}-prefix`
        )
        this.mountLiteral(
            "family",
            ".bib-subfield-family .bib-subfield-content",
            this.currentValue.family,
            `${idBase}-family`
        )
        this.mountLiteral(
            "suffix",
            ".bib-subfield-suffix .bib-subfield-content",
            this.currentValue.suffix,
            `${idBase}-suffix`
        )

        this.typeSwitch.innerElement
            .querySelector("input.useprefix")
            ?.addEventListener(
                "change",
                event => {
                    const cb = event.currentTarget as HTMLInputElement
                    this.currentValue.useprefix = cb.checked
                },
                {signal: this.formAbort?.signal}
            )
    }

    drawOrganizationForm(): void {
        this.typeSwitch.innerElement.innerHTML = `
            <div class="bib-name-org-row">
                <div class="bib-subfield bib-subfield-org fw-floating-field">
                    <label>${escapeText(gettext("Organization name"))}</label>
                    <div class="bib-subfield-content literal-text"></div>
                </div>
            </div>
        `
        this.mountLiteral(
            "literal",
            ".bib-subfield-org .bib-subfield-content",
            this.currentValue.literal
        )
    }

    get value(): NameDictObject | false {
        if (this.realPerson) {
            const familyValue = this.fields.family.value as NodeArray | false
            const givenValue = this.fields.given.value as NodeArray | false
            const prefixValue = this.fields.prefix.value as NodeArray | false
            const suffixValue = this.fields.suffix.value as NodeArray | false
            if (!familyValue && !givenValue && !prefixValue && !suffixValue) {
                return false
            }
            const returnObject: NameDictObject = {
                family: familyValue ? familyValue : [],
                given: givenValue ? givenValue : []
            }
            if (prefixValue) {
                returnObject["prefix"] = prefixValue
                returnObject["useprefix"] = (
                    this.typeSwitch.innerElement.querySelector(
                        "input.useprefix"
                    ) as HTMLInputElement
                ).checked
                    ? true
                    : false
            }
            if (suffixValue) {
                returnObject["suffix"] = suffixValue
            }
            return returnObject
        } else {
            const literalValue = this.fields.literal.value as
                | NodeArray
                | false
            if (!literalValue) {
                return false
            }
            return {
                literal: literalValue
            }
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
    }
}
