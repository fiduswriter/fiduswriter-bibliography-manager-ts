import {TokenInput} from "fwtoolkit"

export class TagListForm {
    dom: HTMLElement
    initialValue: string[]
    tokenInput!: TokenInput

    constructor(dom: HTMLElement, initialValue: string[] = []) {
        this.dom = dom
        this.initialValue = initialValue
    }

    init(): void {
        let nextTokenId = 0
        this.tokenInput = new TokenInput({
            dom: this.dom,
            value: this.initialValue.map(label => ({
                id: `keyword-${++nextTokenId}`,
                label
            })),
            label: gettext("Keywords"),
            placeholder: gettext("Add a keyword"),
            hint: gettext(
                "Press Enter or comma to add a keyword. Paste a list to add several."
            ),
            separators: [",", ";", "\n"],
            createToken: label => ({
                id: `keyword-${++nextTokenId}`,
                label
            })
        })
    }

    get value(): string[] | false {
        const formValue = this.tokenInput.getValue().map(token => token.label)
        return formValue.length > 0 ? formValue : false
    }

    check(): boolean {
        return true
    }

    destroy(): void {
        this.tokenInput?.destroy()
    }
}
