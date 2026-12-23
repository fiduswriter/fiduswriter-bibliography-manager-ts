import {describe, test, expect, beforeEach, jest} from "@jest/globals"

;(globalThis as unknown as {gettext: (s: string) => string}).gettext = s => s

class FakeLiteralFieldForm {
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

const {RangeFieldForm} = await import("../src/form/fields/range.js")
const {RangeListForm} = await import("../src/form/fields/range_list.js")

const nodeArr = (text: string) => [{type: "text", text}]

describe("RangeFieldForm (Design 5 icon switch)", () => {
    beforeEach(() => {
        document.body.innerHTML = ""
    })

    test("defaults to single-value mode with icon switch and floating label", () => {
        const dom = document.createElement("div")
        const form = new RangeFieldForm(dom, [], "Pages")
        form.init()

        expect(form.range).toBe(false)
        const sw = dom.querySelector(".fw-type-switch--icon") as HTMLElement
        expect(sw).not.toBeNull()
        expect(sw.getAttribute("aria-label")).toBe("Single value")
        expect(
            dom.querySelector(".fw-icon-switch-thumb i")?.className
        ).toContain("fa-1")
        expect(
            dom.querySelector(".single-value > label")?.textContent
        ).toBe("Pages")
        expect(dom.querySelector(".range-from")).toBeNull()
        expect(form.value).toBe(false)
        form.destroy()
    })

    test("switches between single value and range with From/To boxes and preserves inputs", () => {
        const dom = document.createElement("div")
        const form = new RangeFieldForm(dom, [nodeArr("12")], "Pages")
        form.init()

        expect(form.value).toEqual([nodeArr("12")])

        // Switch to Range
        ;(dom.querySelector(".fw-type-switch") as HTMLButtonElement).click()
        expect(form.range).toBe(true)
        expect(dom.querySelector(".fw-type-switch")?.getAttribute("aria-label")).toBe("Range")
        expect(
            dom.querySelector(".fw-icon-switch-thumb i")?.className
        ).toContain("fa-arrows-left-right")
        expect(dom.querySelector(".range-from > label")?.textContent).toBe("From")
        expect(dom.querySelector(".range-to > label")?.textContent).toBe("To")
        // From box pre-filled with previous single value
        expect(
            (form.fields.from as FakeLiteralFieldForm).value
        ).toEqual(nodeArr("12"))
        expect(form.value).toEqual([
            nodeArr("12"),
            [{type: "text", text: ""}]
        ])

        // Fill To and switch back to Single -> keeps first value as [from]
        ;(form.fields.to as FakeLiteralFieldForm).setValue("25")
        expect(form.value).toEqual([nodeArr("12"), nodeArr("25")])

        ;(dom.querySelector(".fw-type-switch") as HTMLButtonElement).click()
        expect(form.range).toBe(false)
        expect(form.value).toEqual([nodeArr("12")])

        // Switch back to Range -> From and To values restored
        ;(dom.querySelector(".fw-type-switch") as HTMLButtonElement).click()
        expect(form.value).toEqual([nodeArr("12"), nodeArr("25")])
        form.destroy()
    })

    test("initializes in range mode when given two values", () => {
        const dom = document.createElement("div")
        const form = new RangeFieldForm(dom, [nodeArr("5"), nodeArr("9")], "Pages")
        form.init()
        expect(form.range).toBe(true)
        expect(form.value).toEqual([nodeArr("5"), nodeArr("9")])
        form.destroy()
    })
})

describe("RangeListForm cards and +/- controls", () => {
    test("renders items inside card without table and manages + and -", () => {
        const dom = document.createElement("div")
        const list = new RangeListForm(
            dom,
            [[nodeArr("1")]],
            "Pages"
        )
        list.init()

        expect(dom.querySelector("table")).toBeNull()
        expect(dom.querySelectorAll(".bib-item").length).toBe(1)
        expect(
            (dom.querySelector(".bib-item-remove") as HTMLButtonElement).hidden
        ).toBe(true)
        expect(list.value).toEqual([[nodeArr("1")]])

        // Add second range item via + button
        ;(dom.querySelector(".bib-item-add") as HTMLButtonElement).click()
        expect(dom.querySelectorAll(".bib-item").length).toBe(2)
        const second = list.itemGroup.controllers[1]
        // Set second item to range mode and fill From/To
        second.dom.querySelector(".fw-type-switch").dispatchEvent(
            new MouseEvent("click", {bubbles: true})
        )
        ;(second.fields.from as FakeLiteralFieldForm).setValue("30")
        ;(second.fields.to as FakeLiteralFieldForm).setValue("40")
        expect(list.value).toEqual([
            [nodeArr("1")],
            [nodeArr("30"), nodeArr("40")]
        ])

        // Remove second item via '-' -> back to 1 item with remove hidden
        ;(
            dom.querySelectorAll(".bib-item-remove")[1] as HTMLButtonElement
        ).click()
        expect(dom.querySelectorAll(".bib-item").length).toBe(1)
        expect(list.value).toEqual([[nodeArr("1")]])
        expect(
            (dom.querySelector(".bib-item-remove") as HTMLButtonElement).hidden
        ).toBe(true)
        list.destroy()
        expect(dom.children.length).toBe(0)
    })
})
