import {beforeEach, describe, expect, jest, test} from "@jest/globals"

const inputs: MockTokenInput[] = []

class MockTokenInput {
    options: Record<string, any>
    tokens: Array<{id: string; label: string}>
    destroyed = false

    constructor(options: Record<string, any>) {
        this.options = options
        this.tokens = [...(options.value ?? [])]
        inputs.push(this)
    }

    getValue(): Array<{id: string; label: string}> {
        return this.tokens.map(token => ({...token}))
    }

    destroy(): void {
        this.destroyed = true
    }
}

jest.unstable_mockModule("fwtoolkit", () => ({
    TokenInput: MockTokenInput
}))

const {TagListForm} = await import("../src/form/fields/tag_list.js")

beforeEach(() => {
    inputs.length = 0
    ;(globalThis as Record<string, unknown>).gettext = (text: string) => text
})

describe("TagListForm", () => {
    test("keeps bibliography keywords as host-owned strings", () => {
        const form = new TagListForm(document.createElement("div"), [
            "History",
            "Archives"
        ])
        form.init()

        expect(inputs[0].tokens).toEqual([
            {id: "keyword-1", label: "History"},
            {id: "keyword-2", label: "Archives"}
        ])
        expect(inputs[0].options.separators).toEqual([",", ";", "\n"])
        expect(form.value).toEqual(["History", "Archives"])
        expect(form.check()).toBe(true)

        inputs[0].tokens.push(inputs[0].options.createToken("Methods"))
        expect(form.value).toEqual(["History", "Archives", "Methods"])
        expect(inputs[0].tokens[2].id).toBe("keyword-3")
    })

    test("omits an empty keyword field and destroys the toolkit input", () => {
        const form = new TagListForm(document.createElement("div"))
        form.init()
        expect(form.value).toBe(false)

        form.destroy()
        form.destroy()
        expect(inputs[0].destroyed).toBe(true)
    })
})
