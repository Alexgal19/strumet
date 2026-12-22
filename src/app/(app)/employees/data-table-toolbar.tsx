"use client"

import React from "react"
import { Table } from "@tanstack/react-table"
import { Search, X, Filter } from "lucide-react"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options"
import { DataTableFacetedFilter } from "@/components/data-table/data-table-faceted-filter"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useIsMobile } from "@/hooks/use-mobile"
import { useI18n } from "@/lib/i18n"

interface DataTableToolbarProps<TData> {
  table: Table<TData>
  departmentOptions: { label: string; value: string }[]
  jobTitleOptions: { label: string; value: string }[]
  managerOptions: { label: string; value: string }[]
  nationalityOptions: { label: string; value: string }[]
  lastNameOptions?: { label: string; value: string }[]
  /** Dodatkowe przyciski obok filtrów (menu listy na telefonie). */
  actions?: React.ReactNode
}
export function DataTableToolbar<TData>({
  table,
  departmentOptions,
  jobTitleOptions,
  managerOptions,
  nationalityOptions,
  lastNameOptions,
  actions,
}: DataTableToolbarProps<TData>) {
  const isFiltered = table.getState().columnFilters.length > 0
  const isMobile = useIsMobile()
  const { t } = useI18n()
  const searchValue = (table.getState().globalFilter as string) ?? ""
  const filteredCount = table.getFilteredRowModel().rows.length
  const totalCount = table.getCoreRowModel().rows.length

  const filters = (
    <>

      {lastNameOptions && table.getColumn("lastName") && (
        <DataTableFacetedFilter
          column={table.getColumn("lastName")}
          title={t('employee.lastName')}
          options={lastNameOptions}
        />
      )}
      {table.getColumn("department") && (
        <DataTableFacetedFilter
          column={table.getColumn("department")}
          title={t('employee.department')}
          options={departmentOptions}
        />
      )}
      {table.getColumn("jobTitle") && (
        <DataTableFacetedFilter
          column={table.getColumn("jobTitle")}
          title={t('employee.jobTitle')}
          options={jobTitleOptions}
        />
      )}
      {table.getColumn("manager") && (
        <DataTableFacetedFilter
          column={table.getColumn("manager")}
          title={t('employee.manager')}
          options={managerOptions}
        />
      )}
      {table.getColumn("nationality") && (
        <DataTableFacetedFilter
          column={table.getColumn("nationality")}
          title={t('employee.nationality')}
          options={nationalityOptions}
        />
      )}
    </>
  )

  const sorting = table.getState().sorting
  const filterCount = table.getState().columnFilters.length

  return (
    <div className={isMobile ? "flex items-center gap-2 pb-2" : "flex flex-wrap items-center gap-2"}>
      <div className="relative flex-1 min-w-0 md:flex-none">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label={t('employee.searchLabel')}
          placeholder={isMobile ? t('common.search') : t('employee.searchPlaceholder')}
          value={searchValue}
          onChange={(event) => table.setGlobalFilter(event.target.value)}
          className="h-10 w-full rounded-xl border-transparent bg-secondary pl-9 pr-10 md:w-72"
        />
        {searchValue && (
          <button
            type="button"
            aria-label={t('employee.clearSearch')}
            title={t('employee.clearSearch')}
            onClick={() => table.setGlobalFilter("")}
            className="absolute right-0 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <Sheet>
        <SheetTrigger asChild>
          <Button variant="secondary" className="relative h-10 shrink-0 gap-2 rounded-xl px-3">
            <Filter className="h-4 w-4" />
            <span className="sr-only md:not-sr-only">{t('employee.filter')}</span>
            {isFiltered && (
              <Badge className="absolute -right-1 -top-1 h-5 min-w-5 justify-center rounded-full px-1 md:static">
                {filterCount}
              </Badge>
            )}
          </Button>
        </SheetTrigger>
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          className={
            isMobile
              ? "max-h-[80dvh] overflow-y-auto rounded-t-3xl flex flex-col pb-[env(safe-area-inset-bottom)]"
              : "w-[300px] sm:w-[360px]"
          }
        >
          <SheetHeader className="mb-4">
            <SheetTitle>{t('employee.filtering')}</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-3">
            {isMobile && (
              <Select
                value={sorting.length > 0 ? `${sorting[0].id}:${sorting[0].desc ? 'desc' : 'asc'}` : ''}
                onValueChange={(val) => {
                  const [id, dir] = val.split(':')
                  table.setSorting([{ id, desc: dir === 'desc' }])
                }}
              >
                <SelectTrigger className="h-11 w-full" aria-label={t('employee.sortBy')}>
                  <SelectValue placeholder={t('employee.sortBy')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fullName:asc">{t('employee.sortNameAsc')}</SelectItem>
                  <SelectItem value="fullName:desc">{t('employee.sortNameDesc')}</SelectItem>
                  <SelectItem value="hireDate:desc">{t('employee.sortHireNewest')}</SelectItem>
                  <SelectItem value="hireDate:asc">{t('employee.sortHireOldest')}</SelectItem>
                  <SelectItem value="department:asc">{t('employee.sortDepartment')}</SelectItem>
                  <SelectItem value="jobTitle:asc">{t('employee.sortJobTitle')}</SelectItem>
                </SelectContent>
              </Select>
            )}
            {filters}
            {isFiltered && (
              <Button variant="ghost" onClick={() => table.resetColumnFilters()} className="w-full justify-center">
                {t('employee.clearFilters')}
                <X className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
          {isMobile && (
            <SheetClose asChild>
              <Button className="w-full mt-3">
                {t('employee.showResults', { count: filteredCount, total: totalCount })}
              </Button>
            </SheetClose>
          )}
        </SheetContent>
      </Sheet>

      {(searchValue || isFiltered) && (
        <span className="hidden shrink-0 text-xs text-muted-foreground md:inline">
          {t('employee.foundCount', { count: filteredCount, total: totalCount })}
        </span>
      )}

      {actions}

      {!isMobile && (
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <DataTableViewOptions table={table} />
        </div>
      )}
    </div>
  )
}
