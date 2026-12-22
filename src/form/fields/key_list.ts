import {KeyFieldForm} from "./key.js"
import {ItemListGroup} from "./item_list.js"
import type {BibFieldType} from "../../types/biblio.js"

export class KeyListForm {
    dom: HTMLElement
    fieldType: BibFieldType | undefined
    placeHolder: string | false
    itemGroup: ItemListGroup<unknown, KeyFieldForm>

    constructor(
        dom: HTMLElement,
        initialValue: unknown[] = [""],
        placeHolder: string | false = false,
        fieldType: BibFieldType | undefined = undefined
    ) {
        this.dom = dom
        this.fieldType = fieldType
        this.placeHolder = placeHolder
        this.itemGroup = new ItemListGroup<unknown, KeyFieldForm>({
            dom,
            initialValues: initialValue,
            emptyValue: () => "",
            itemClass: "key-field",
            createController: (mountEl, value) => {
                const fieldHandler = new KeyFieldForm(
                    mountEl,
                    value,
                    this.placeHolder,
                    this.fieldType
                )
                fieldHandler.init()
                return fieldHandler
            }
        })
    }

    init(): void {
        // Items are rendered by the ItemListGroup constructor.
    }

    get value(): unknown[] | false {
        const formValue = this.itemGroup.values
        if (formValue.length === 0) {
            return false
        }
        return formValue
    }

    check(): boolean {
        return this.itemGroup.check()
    }

    destroy(): void {
        this.itemGroup.destroy()
    }
}
