export enum UserRole {
  SUPER_ADMIN = 'Super_Admin',
  ADMIN = 'admin',
  SALES_REP = 'Sales_Rep',
  PURCHASING_OFFICER = 'Purchasing_Officer',
  INVENTORY_MANAGER = 'Inventory_Manager',
  CASHIER = 'Cashier',
  DEMO = 'Demo'
}

export enum ProductType {
  MANUFACTURED = 'manufactured',
  TRADED = 'traded'
}

export enum ProductLevel {
  PIECE = 'قطعة',
  KIT = 'طقم'
}

export enum ProductCategoryType {
  RAW_MATERIAL = 'raw_material',
  PART = 'part',
  KIT = 'kit'
}

export enum InvoiceType {
  INVOICE = 'invoice',
  RETURN = 'return'
}

export enum PaymentMethod {
  CASH = 'Cash',
  TRANSFER = 'Transfer',
  CHECK = 'Check',
  CREDIT = 'Credit'
}
