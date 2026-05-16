# Sample Business Requirements
# 
# This file demonstrates the markdown format the system extracts from.
# Use it as a template for your own business documents.

# Order Management System — Requirements

## Domain Entities

**Order**: Represents a customer purchase containing one or more line items, a shipping address, payment details, and a lifecycle status.

**Customer**: A registered user who can browse products, place orders, and track delivery status.

**Product**: A purchasable item with name, description, price, stock quantity, and category.

**LineItem**: A single product within an order, with quantity and unit price at time of purchase.

**Payment**: A payment transaction associated with an order, including method, amount, and confirmation status.

**Shipment**: A physical delivery tracking record linked to a fulfilled order.

## Must-Have Requirements

- [ ] Customers can browse and search the product catalog by name and category
- [ ] Customers can add products to a shopping cart before checkout
- [ ] Customers can place an order from their cart with a selected shipping address
- [ ] Orders must be validated for inventory before confirmation
- [ ] Customers receive an email confirmation when an order is placed
- [ ] Customers can view their order history with current statuses
- [ ] Customers can cancel an order while it is still in "pending" status
- [ ] Admins can update order status through the fulfillment pipeline

## Should-Have Requirements

- [ ] Customers can track shipment in real-time using a tracking number
- [ ] Customers receive email and push notifications on status changes
- [ ] Admins can generate order reports filtered by date range and status

## Nice-to-Have Requirements

- [ ] Customers can re-order from a previous purchase in one click
- [ ] Customers can save multiple shipping addresses

## Business Rules

Rule: An Order cannot be cancelled after its status has moved to "shipped"
Rule: Payment must be verified and confirmed before an Order moves to "confirmed" status
Rule: A LineItem quantity must be a positive integer greater than zero
Constraint: A single Order may contain a maximum of 50 line items
Constraint: Product price is locked at the time of Order creation and cannot change retroactively
Policy: Refunds must be initiated within 30 days of the delivery date
Policy: Orders below the minimum order value of $10 cannot be placed

## Order Lifecycle Flow

1. Customer adds products to cart
2. Customer proceeds to checkout and selects shipping address
3. System validates product availability and stock levels
4. Customer selects payment method and confirms order
5. System processes payment via payment gateway
6. System creates Order with status "pending"
7. System sends order confirmation email to Customer
8. Admin reviews and moves Order to "confirmed"
9. Warehouse team prepares shipment
10. Admin marks Order as "shipped" and attaches tracking number
11. Customer receives shipment notification with tracking link
12. Delivery service delivers package
13. Order status moves to "delivered"

## Customer Registration Flow

1. Customer visits registration page
2. Customer fills in email, password, and profile details
3. System validates email uniqueness
4. System sends email verification link
5. Customer clicks verification link
6. Account is activated and Customer can log in

## Admin Order Management Flow

1. Admin logs into the admin dashboard
2. Admin navigates to Orders list with filters
3. Admin selects an order to review
4. Admin updates order status with optional notes
5. System triggers appropriate customer notifications
