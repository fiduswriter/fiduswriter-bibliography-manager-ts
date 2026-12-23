import {describe, test, expect, beforeEach, jest} from "@jest/globals"

;(globalThis as unknown as {gettext: (s: string) => string}).gettext = s => s

// Faithful CheckableList mock matching fwtoolkit's DOM contract.
class MockCheckableList {
    options: {
        options: {id: string | number; label: string}[]
        initialValue?: (string | number)[]
        multiple?: boolean
    }
    dom: HTMLElement
    selected: Set<string | number>

    constructor(options: {
        dom: HTMLElement
        options: {id: string | number; label: string}[]
        initialValue?: (string | number)[]
        multiple?: boolean
    }) {
        this.options = options
        this.dom = options.dom
        this.selected = new Set(options.initialValue || [])
        this.render()
    }

    render(): void {
        this.dom.innerHTML = this.options.options
            .map(
                option =>
                    `<div class="fw-checkable fw-checkable-label${
                        this.selected.has(option.id) ? " fw-checked" : ""
                    }" data-id="${option.id}">${option.label}</div>`
            )
            .join("")
        this.dom.querySelectorAll(".fw-checkable-label").forEach(el => {
            el.addEventListener("click", () => {
                const id = Number(el.getAttribute("data-id"))
                if (this.selected.has(id)) {
                    this.selected.delete(id)
                    el.classList.remove("fw-checked")
                } else {
                    this.selected.add(id)
                    el.classList.add("fw-checked")
                }
            })
        })
    }

    get value(): (string | number)[] {
        const allNumeric = this.options.options.every(
            option => typeof option.id === "number"
        )
        return Array.from(this.selected).map(id =>
            allNumeric ? Number(id) : id
        )
    }
}

class MockDialog {
    options: {body: string; onClose?: () => void}
    dialogEl: HTMLElement

    constructor(options: {body: string; onClose?: () => void}) {
        this.options = options
        this.dialogEl = document.createElement("div")
        this.dialogEl.id = "mock-bib-dialog"
        this.dialogEl.innerHTML = options.body
        document.body.appendChild(this.dialogEl)
    }

    open(): void {}

    close(): void {
        this.options.onClose?.()
        this.dialogEl.remove()
    }
}

class MockDialogTabs {
    tabs: {id: string; title: string; template: () => string}[]

    constructor(tabs: {id: string; title: string; template: () => string}[]) {
        this.tabs = tabs
    }

    render(): string {
        return this.tabs
            .map(tab => `<div id="${tab.id}">${tab.template()}</div>`)
            .join("")
    }

    bind(): void {}
}

jest.unstable_mockModule("fwtoolkit", () => ({
    CheckableList: MockCheckableList,
    Dialog: MockDialog,
    DialogTabs: MockDialogTabs,
    addAlert: () => {},
    escapeText: (s: string) =>
        String(s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;"),
    initFloatingLabels: () => {},
    gettext: (s: string) => s,
    getFocusIndex: () => 0,
    setFocusIndex: () => {},
    icon: () => document.createElement("span"),
    TypeSwitch: class {},
    InputList: class {},
    InlineInput: class {},
    TokenInput: class {}
}))

jest.unstable_mockModule("prosemirror-model", () => ({
    Schema: class {}
}))

jest.unstable_mockModule("prosemirror-commands", () => ({
    toggleMark: () => () => true
}))

const {BibEntryForm} = await import("../src/form/index.js")
import type {BibCategory} from "../src/types/biblio.js"

function makeMockDB(initialCats: BibCategory[]) {
    const cats = [...initialCats]
    return {
        cats,
        db: {
            10: {bib_type: false, cats: [5], entry_key: "k", fields: {}}
        },
        savedRequests: [] as {ids: number[]; titles: string[]}[],
        async saveCategories(req: {ids: number[]; titles: string[]}) {
            this.savedRequests.push(req)
            const next: BibCategory[] = []
            for (let i = 0; i < req.ids.length; i++) {
                const id = req.ids[i]
                if (id) {
                    const existing = next.find(c => c.id === id) ||
                        cats.find(c => c.id === id)
                    next.push({
                        id,
                        category_title: req.titles[i]
                    })
                    if (existing) existing.category_title = req.titles[i]
                } else {
                    const newId = Math.max(0, ...next.map(c => c.id)) + 1
                    next.push({id: newId, category_title: req.titles[i]})
                }
            }
            cats.length = 0
            cats.push(...next)
            return [...cats]
        }
    }
}

const tick = () => new Promise(resolve => setTimeout(resolve, 0))

describe("BibEntryForm inline category creation", () => {
    beforeEach(() => {
        document.body.innerHTML = ""
    })

    test("newly added category is immediately selected (click button)", async () => {
        const bibDB = makeMockDB([
            {id: 1, category_title: "Alpha"},
            {id: 2, category_title: "Beta"}
        ])
        const form = new BibEntryForm(bibDB as never)
        form.init()
        await tick()
        form.renderCategories(bibDB.cats)

        // Pre-select Beta by clicking its label
        const betaLabel = [...document.querySelectorAll(".fw-checkable-label")].find(
            el => el.textContent === "Beta"
        ) as HTMLElement
        betaLabel.click()

        // Type a new category and click Add button
        const input = document.getElementById("new-category") as HTMLInputElement
        input.value = "Gamma New"
        ;(document.getElementById("add-category-btn") as HTMLButtonElement).click()
        await tick()

        // Input cleared
        expect(input.value).toBe("")

        // Newly added category is checked immediately AND Beta stayed checked
        expect(form.catsForm!.value.sort()).toEqual([2, 3])
        const gammaLabel = [...document.querySelectorAll(".fw-checkable-label")].find(
            el => el.textContent === "Gamma New"
        ) as HTMLElement
        expect(gammaLabel.classList.contains("fw-checked")).toBe(true)
        expect(bibDB.cats.length).toBe(3)

        // Saving the bibliography item includes the new category in `cats`
        expect(form.value.cats.sort()).toEqual([2, 3])
        form.destroyFields()
    })

    test("Enter key in new-category input also adds and selects it", async () => {
        const bibDB = makeMockDB([{id: 5, category_title: "Existing"}])
        const form = new BibEntryForm(bibDB as never, false, 10)
        // Existing entry with category 5 selected initially
        form.init()
        await tick()
        form.renderCategories(bibDB.cats)

        const input = document.getElementById("new-category") as HTMLInputElement
        input.value = "Via Enter"
        input.dispatchEvent(
            new KeyboardEvent("keydown", {key: "Enter", bubbles: true})
        )
        await tick()

        expect(bibDB.cats.length).toBe(2)
        const newCat = bibDB.cats.find(c => c.category_title === "Via Enter")!
        expect(form.catsForm!.value.map(Number).sort()).toEqual(
            [5, newCat.id].sort()
        )
        expect(input.value).toBe("")
        form.destroyFields()
    })
})
