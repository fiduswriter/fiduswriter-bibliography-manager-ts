import {beforeEach, describe, expect, jest, test} from "@jest/globals"
import type {BibDBCollection} from "../src/types/biblio.js"

interface BibExportContext {
    bibDB: BibDBCollection
    pks: number[]
}

interface RegistryFormat {
    id: string
    label: string
    filename?: string
    mimeType?: string
    action: (context: BibExportContext) => void | Promise<void>
}

const registryInstances: MockExportFormatRegistry[] = []

class MockExportFormatRegistry {
    private readonly formats = new Map<string, RegistryFormat>()

    constructor(formats: readonly RegistryFormat[] = []) {
        formats.forEach(format => this.register(format))
        registryInstances.push(this)
    }

    register(format: RegistryFormat): void {
        this.formats.set(format.id, {...format})
    }

    get(id: string): RegistryFormat | undefined {
        const format = this.formats.get(id)
        return format ? {...format} : undefined
    }

    list(): RegistryFormat[] {
        return Array.from(this.formats.values(), format => ({...format}))
    }
}

interface MockDialogOptions {
    id: string
    title: string
    body: string
    buttons: Array<{
        text?: string
        type?: string
        click?: () => void
    }>
}

const dialogs: MockDialog[] = []

class MockDialog {
    readonly options: MockDialogOptions
    closed = false

    constructor(options: MockDialogOptions) {
        this.options = options
        dialogs.push(this)
    }

    open(): void {
        document.body.innerHTML = this.options.body
    }

    close(): void {
        this.closed = true
        document.body.innerHTML = ""
    }
}

const saveFile = jest.fn(
    async (_blob: Blob, _filename: string, _options: Record<string, unknown>) =>
        true
)

;(globalThis as Record<string, unknown>).gettext = (text: string) =>
    `localized:${text}`

jest.unstable_mockModule("fwtoolkit", () => ({
    Dialog: MockDialog,
    ExportFormatRegistry: MockExportFormatRegistry
}))
jest.unstable_mockModule("@fiduswriter/document/exporter/save", () => ({
    saveFile
}))

const {
    BIB_EXPORT_FORMATS,
    BibLatexFileExporter,
    exportBibFile,
    exportBibFileDialog,
    serializeBibDB
} = await import("../src/export/index.js")

const registry = registryInstances[0]
const originalFormats = registry.list()

const bibDB: BibDBCollection = {
    db: {
        1: {
            id: 1,
            cats: [2],
            bib_type: "book",
            entry_key: "doe2020",
            fields: {
                title: [{type: "text", text: "Example Book"}],
                author: [
                    {
                        family: [{type: "text", text: "Doe"}],
                        given: [{type: "text", text: "Jane"}]
                    }
                ],
                date: "2020",
                publisher: [[{type: "text", text: "Example Press"}]]
            }
        },
        2: {
            id: 2,
            cats: [],
            bib_type: "article",
            entry_key: "other",
            fields: {
                title: [{type: "text", text: "Other Article"}]
            }
        }
    },
    cats: [{id: 2, category_title: "History"}],
    saveBibEntries: async () => [],
    saveCategories: async () => [],
    deleteBibEntries: async () => []
}

const expectedBibLatex = `@book{doe2020,
title = {Example Book},
author = {given={Jane}, family={Doe}},
date = {2020},
publisher = {Example Press}
}`

beforeEach(() => {
    originalFormats.forEach(format => registry.register(format))
    saveFile.mockClear()
    dialogs.length = 0
    document.body.innerHTML = ""
})

describe("bibliography export registry", () => {
    test("keeps the three ordered format IDs and localized file metadata", () => {
        expect(registry.list().map(format => format.id)).toEqual([
            "bibliojson",
            "biblatex",
            "csl_json"
        ])
        expect(BIB_EXPORT_FORMATS.map(format => format.id)).toEqual([
            "bibliojson",
            "biblatex",
            "csl_json"
        ])
        expect(
            registry.list().map(({id, label, filename, mimeType}) => ({
                id,
                label,
                filename,
                mimeType
            }))
        ).toEqual([
            {
                id: "bibliojson",
                label: "localized:BiblioJSON",
                filename: "bibliography.json",
                mimeType: "application/json"
            },
            {
                id: "biblatex",
                label: "localized:BibLaTeX",
                filename: "bibliography.bib",
                mimeType: "application/x-bibtex"
            },
            {
                id: "csl_json",
                label: "localized:CSL JSON",
                filename: "bibliography-csl.json",
                mimeType: "application/json"
            }
        ])
    })

    test("renders registry options with BiblioJSON selected by default", () => {
        exportBibFileDialog(bibDB, [1, 2])

        const radios = Array.from(
            document.querySelectorAll<HTMLInputElement>(
                'input[name="bib-export-format"]'
            )
        )
        expect(radios.map(radio => radio.value)).toEqual([
            "bibliojson",
            "biblatex",
            "csl_json"
        ])
        expect(
            radios.filter(radio => radio.checked).map(radio => radio.value)
        ).toEqual(["bibliojson"])
        expect(
            radios.map(
                radio => radio.parentElement?.querySelector("span")?.textContent
            )
        ).toEqual([
            "localized:BiblioJSON",
            "localized:BibLaTeX",
            "localized:CSL JSON"
        ])
    })

    test("dispatches the selected registered action with the bibliography context", () => {
        const action = jest.fn()
        registry.register({...registry.get("csl_json")!, action})

        exportBibFileDialog(bibDB, [1])
        document.querySelector<HTMLInputElement>(
            'input[name="bib-export-format"][value="bibliojson"]'
        )!.checked = false
        document.querySelector<HTMLInputElement>(
            'input[name="bib-export-format"][value="csl_json"]'
        )!.checked = true
        dialogs[0].options.buttons.find(
            button => button.text === "localized:Export"
        )!.click!()

        expect(action).toHaveBeenCalledTimes(1)
        expect(action).toHaveBeenCalledWith({bibDB, pks: [1]})
        expect(saveFile).not.toHaveBeenCalled()
        expect(dialogs[0].closed).toBe(true)
    })
})

describe("legacy bibliography serialization and export", () => {
    test("keeps the BiblioJSON, BibLaTeX and CSL JSON serialization switch", () => {
        expect(serializeBibDB(bibDB.db, [1], "bibliojson")).toBe(
            JSON.stringify(
                {
                    "1": {
                        bib_type: "book",
                        entry_key: "doe2020",
                        fields: bibDB.db[1].fields
                    }
                },
                null,
                2
            )
        )
        expect(serializeBibDB(bibDB.db, [1], "biblatex")).toBe(expectedBibLatex)
        expect(JSON.parse(serializeBibDB(bibDB.db, [1], "csl_json"))).toEqual({
            "1": {
                title: "Example book",
                author: [{given: "Jane", family: "Doe"}],
                issued: {"date-parts": [[2020]]},
                publisher: "Example Press",
                type: "book",
                id: "1"
            }
        })
    })

    test("keeps exportBibFile defaulting to BibLaTeX save delivery", async () => {
        await exportBibFile(bibDB, [1])

        expect(saveFile).toHaveBeenCalledTimes(1)
        const [blob, filename, options] = saveFile.mock.calls[0]
        expect(blob.type).toBe("application/x-bibtex")
        expect(await blob.text()).toBe(expectedBibLatex)
        expect(filename).toBe("bibliography.bib")
        expect(options).toEqual({
            description: "Bibliography",
            mimeType: "application/x-bibtex",
            extensions: [".bib"]
        })
    })

    test("keeps BibLatexFileExporter on the legacy BibLaTeX path", async () => {
        new BibLatexFileExporter(bibDB, [1]).init()
        await new Promise(resolve => setTimeout(resolve, 0))

        expect(saveFile).toHaveBeenCalledTimes(1)
        const [blob, filename] = saveFile.mock.calls[0]
        expect(await blob.text()).toBe(expectedBibLatex)
        expect(filename).toBe("bibliography.bib")
    })
})
