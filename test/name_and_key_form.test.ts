import {describe, test, expect, beforeEach, jest} from "@jest/globals"

;(globalThis as unknown as {gettext: (s: string) => string}).gettext = s => s

// Lightweight LiteralFieldForm stub: mimics LiteralFieldForm's value contract
// and DOM shape (.ProseMirror inside mount element) without ProseMirror views.
class FakeLiteralFieldForm {
    static instances: FakeLiteralFieldForm[] = []
    dom: HTMLElement
    destroyed = false
    private current: unknown

    constructor(
        dom: HTMLElement,
        initialValue: unknown = [],
        _placeholder: string | false = false
    ) {
        this.dom = dom
        this.current =
            Array.isArray(initialValue) && initialValue.length
                ? initialValue
                : false
        this.dom.innerHTML = `<div class="ProseMirror" contenteditable="true"><div class="literal"></div></div>`
        this.syncText()
        FakeLiteralFieldForm.instances.push(this)
    }

    init(): void {}

    get value(): unknown {
        return this.current
    }

    check(): boolean {
        return true
    }

    destroy(): void {
        this.destroyed = true
    }

    setValue(text: string): void {
        this.current = text ? [{type: "text", text}] : false
        this.syncText()
    }

    private syncText(): void {
        const pm = this.dom.querySelector(".ProseMirror") as HTMLElement
        const text =
            Array.isArray(this.current)
                ? (this.current as {text?: string}[])
                      .map(n => n.text || "")
                      .join("")
                : ""
        pm.textContent = text
        pm.dispatchEvent(new Event("input", {bubbles: true}))
    }
}

jest.unstable_mockModule("../src/form/fields/literal.js", () => ({
    LiteralFieldForm: FakeLiteralFieldForm
}))

const {NameFieldForm} = await import("../src/form/fields/name.js")
const {NameListForm} = await import("../src/form/fields/name_list.js")
const {KeyFieldForm} = await import("../src/form/fields/key.js")
const {KeyListForm} = await import("../src/form/fields/key_list.js")

const nodeArr = (text: string) => [{type: "text", text}]

const setFieldText = (
    form: {
        fields: Record<string, unknown>
    },
    key: string,
    text: string
) => {
    ;(form.fields[key] as FakeLiteralFieldForm).setValue(text)
}

describe("NameFieldForm (Design 5)", () => {
    beforeEach(() => {
        FakeLiteralFieldForm.instances = []
        document.body.innerHTML = ""
    })

    test("defaults to person mode with icon switch and labeled subfields", () => {
        const dom = document.createElement("div")
        document.body.appendChild(dom)
        const form = new NameFieldForm(dom)
        form.init()

        expect(form.realPerson).toBe(true)
        const sw = dom.querySelector(".fw-type-switch--icon") as HTMLElement
        expect(sw).not.toBeNull()
        expect(sw.getAttribute("aria-label")).toBe("Person")
        expect(
            dom.querySelector(".fw-icon-switch-thumb i")?.className
        ).toContain("fa-user")

        for (const cls of ["given", "prefix", "family", "suffix"]) {
            const sub = dom.querySelector(`.${cls}`) as HTMLElement
            expect(sub).not.toBeNull()
            expect(sub.querySelector("label")).not.toBeNull()
            expect(sub.querySelector(".ProseMirror")).not.toBeNull()
        }
        expect(dom.querySelector("input.useprefix")).not.toBeNull()
        expect(dom.querySelector("input.useprefix")?.getAttribute("type")).toBe(
            "checkbox"
        )
        form.destroy()
    })

    test("treats literal: [] as person mode, non-empty literal as organization", () => {
        const d1 = document.createElement("div")
        const f1 = new NameFieldForm(d1, {
            literal: [],
            family: nodeArr("Kojima")
        })
        f1.init()
        expect(f1.realPerson).toBe(true)

        const d2 = document.createElement("div")
        const f2 = new NameFieldForm(d2, {literal: nodeArr("UNESCO")})
        f2.init()
        expect(f2.realPerson).toBe(false)
        expect(d2.querySelector(".literal-text .ProseMirror")).not.toBeNull()
        expect(
            d2.querySelector(".bib-subfield-org > label")?.textContent
        ).toBe("Organization name")
        f1.destroy()
        f2.destroy()
    })

    test("switches between person and organization preserving entered values", () => {
        const dom = document.createElement("div")
        const form = new NameFieldForm(dom, {
            given: nodeArr("Anne"),
            family: nodeArr("Kojima"),
            useprefix: false
        })
        form.init()

        expect(form.value).toMatchObject({
            given: nodeArr("Anne"),
            family: nodeArr("Kojima")
        })

        // Switch to organization via icon button
        ;(dom.querySelector(".fw-type-switch") as HTMLButtonElement).click()
        expect(form.realPerson).toBe(false)
        expect(
            dom.querySelector(".fw-icon-switch-thumb i")?.className
        ).toContain("fa-building")

        setFieldText(form, "literal", "IWH")
        expect(form.value).toEqual({literal: nodeArr("IWH")})

        // Switch back to person: earlier given/family are restored
        ;(dom.querySelector(".fw-type-switch") as HTMLButtonElement).click()
        expect(form.realPerson).toBe(true)
        expect((form.fields.given as FakeLiteralFieldForm).value).toEqual(
            nodeArr("Anne")
        )
        expect((form.fields.family as FakeLiteralFieldForm).value).toEqual(
            nodeArr("Kojima")
        )
        form.destroy()
    })

    test("returns false when empty and prefix useprefix only with prefix", () => {
        const dom = document.createElement("div")
        const form = new NameFieldForm(dom)
        form.init()
        expect(form.value).toBe(false)

        setFieldText(form, "family", "Muster")
        expect(form.value).toEqual({
            family: nodeArr("Muster"),
            given: []
        })

        setFieldText(form, "prefix", "von")
        const cb = dom.querySelector("input.useprefix") as HTMLInputElement
        cb.checked = true
        expect(form.value).toMatchObject({
            prefix: nodeArr("von"),
            useprefix: true
        })
        form.destroy()
    })
})

describe("NameListForm item cards and + / - controls", () => {
    test("renders multiple authors in item blocks without a table and preserves DOM on add/remove", () => {
        const dom = document.createElement("div")
        const list = new NameListForm(dom, [
            {family: nodeArr("One")},
            {family: nodeArr("Two")}
        ])
        list.init()

        expect(dom.querySelector("table")).toBeNull()
        let items = dom.querySelectorAll(".bib-item")
        expect(items.length).toBe(2)
        // Both rows have a visible remove button
        items.forEach(item => {
            const rm = item.querySelector(".bib-item-remove") as HTMLElement
            expect(rm.hidden).toBe(false)
        })

        const firstItemBefore = items[0] as HTMLElement
        setFieldText(list.itemGroup.controllers[0], "given", "TypedKeep")

        // Click + on first item inserts a new item after it without destroying first item
        ;(items[0].querySelector(".bib-item-add") as HTMLButtonElement).click()
        items = dom.querySelectorAll(".bib-item")
        expect(items.length).toBe(3)
        expect(items[0]).toBe(firstItemBefore)
        expect(
            (list.itemGroup.controllers[0].fields.given as FakeLiteralFieldForm)
                .value
        ).toEqual(nodeArr("TypedKeep"))

        // Remove the middle item (newly added empty one)
        ;(items[1].querySelector(".bib-item-remove") as HTMLButtonElement).click()
        items = dom.querySelectorAll(".bib-item")
        expect(items.length).toBe(2)
        const values = list.value
        expect(values?.length).toBe(2)

        // Remove down to 1 -> remove buttons hidden again
        ;(items[1].querySelector(".bib-item-remove") as HTMLButtonElement).click()
        items = dom.querySelectorAll(".bib-item")
        expect(items.length).toBe(1)
        expect(
            (items[0].querySelector(".bib-item-remove") as HTMLButtonElement)
                .hidden
        ).toBe(true)
        list.destroy()
    })
})

describe("KeyFieldForm (From list / Custom switch)", () => {
    const keyOptions = {
        options: {de: "German", en: "English"},
        strict: false
    }

    test("strict fields render no switcher at all and only allow list values", () => {
        const dom = document.createElement("div")
        const form = new KeyFieldForm(dom, "de", "Language", {
            type: "f_key",
            strict: true,
            options: {de: "German", en: "English"}
        } as never)
        form.init()

        // No switcher / slider is rendered
        expect(dom.querySelector(".fw-type-switch")).toBeNull()
        expect(dom.querySelector(".fw-icon-switch-thumb")).toBeNull()
        expect(form.typeSwitch).toBeNull()

        // Only the list select is shown
        const sel = dom.querySelector("select.key-selection") as HTMLSelectElement
        expect(sel).not.toBeNull()
        expect(form.predefined).toBe(true)
        expect(form.value).toBe("de")

        // Select another language -> value comes from the select
        sel.value = "en"
        sel.dispatchEvent(new Event("change", {bubbles: true}))
        expect(form.value).toBe("en")

        // Calling drawForm or redraw still never renders a custom input
        form.drawForm()
        expect(form.predefined).toBe(true)
        expect(dom.querySelector(".custom-input")).toBeNull()
        expect(dom.querySelector("select.key-selection")).not.toBeNull()
        expect(form.value).toBe("en")
        form.destroy()
    })

    test("strict fields ignore custom object initial values and show list", () => {
        const dom = document.createElement("div")
        const form = new KeyFieldForm(dom, [{type: "text", text: "Custom"}], "Language", {
            type: "f_key",
            strict: true,
            options: {de: "German", en: "English"}
        } as never)
        form.init()
        expect(form.predefined).toBe(true)
        expect(dom.querySelector(".fw-type-switch")).toBeNull()
        expect(dom.querySelector("select.key-selection")).not.toBeNull()
        expect(form.value).toBe(false)
        form.destroy()
    })

    test("non-strict key switches between list and custom with icon switch", () => {
        const dom = document.createElement("div")
        const form = new KeyFieldForm(dom, "de", "Language", keyOptions as never)
        form.init()

        expect(form.value).toBe("de")
        const sw = dom.querySelector(".fw-type-switch") as HTMLButtonElement
        expect(sw.classList.contains("fw-disabled")).toBe(false)

        sw.click()
        expect(form.predefined).toBe(false)
        expect(form.value).toBe(false)
        expect(
            dom.querySelector(".fw-icon-switch-thumb i")?.className
        ).toContain("fa-pen")

        setFieldText(form, "custom", "Klingon")
        expect(form.value).toEqual(nodeArr("Klingon"))

        sw.click()
        expect(form.predefined).toBe(true)
        form.destroy()
    })

    test("KeyListForm manages multiple values with + and -", () => {
        const dom = document.createElement("div")
        const form = new KeyListForm(
            dom,
            ["de"],
            "Language",
            keyOptions as never
        )
        form.init()

        expect(form.value).toEqual(["de"])
        expect(
            (dom.querySelector(".bib-item-remove") as HTMLButtonElement).hidden
        ).toBe(true)

        ;(dom.querySelector(".bib-item-add") as HTMLButtonElement).click()
        expect(dom.querySelectorAll(".bib-item").length).toBe(2)
        const selects = dom.querySelectorAll("select.key-selection")
        ;(selects[1] as HTMLSelectElement).value = "en"
        expect(form.value).toEqual(["de", "en"])

        ;(
            dom.querySelectorAll(".bib-item-remove")[1] as HTMLButtonElement
        ).click()
        expect(form.value).toEqual(["de"])
        form.destroy()
    })
})
