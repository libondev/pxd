interface Page {
  label: string
  href: string
}

export interface PaginationNavProps {
  prev?: Page
  next?: Page
}
