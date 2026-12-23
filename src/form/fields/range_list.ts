import {RangeFieldForm} from "./range.js"
import {ItemListGroup} from "./item_list.js"
import type {NodeArray, RangeArray} from "../../types/biblio.js"

export class RangeListForm {
    dom: HTMLElement
    placeHolder: string | false
    itemGroup: ItemListGroup<RangeArray, RangeFieldForm>

    constructor(
        dom: HTMLElement,
        initialValue: NodeArray[][] = [[]],
        placeHolder: string | false = false
    ) {
        this.dom = dom
        this.placeHolder = placeHolder
        this.itemGroup = new ItemListGroup<RangeArray, RangeFieldForm>({
            dom,
            initialValues: initialValue as RangeArray[],
            emptyValue: () => [[]],
            itemClass: "range-field",
            createController: (mountEl, value) => {
                const fieldHandler = new RangeFieldForm(
                    mountEl,
                    value as NodeArray[],
                    this.placeHolder
                )
                fieldHandler.init()
                return fieldHandler
            }
        })
    }

    init(): void {
        // Items are rendered by the ItemListGroup constructor.
    }

    get value(): RangeArray[] | false {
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
