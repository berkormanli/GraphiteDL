export interface Repository<T> {
  findById(id: string): Promise<T | undefined>;
  save(entity: T): Promise<void>;
}

export abstract class Entity {
  protected readonly id: string = '';
  getId(): string { return this.id; }
}

export class Order extends Entity {
  public items: string[] = [];
  private total = 0;
  #secret = 1;
  addItem(sku: string, qty: number): void { this.items.push(sku); }
}

export class OrderRepository implements Repository<Order> {
  private store = new Map<string, Order>();
  async findById(id: string) { return this.store.get(id); }
  async save(entity: Order) { this.store.set(entity.getId(), entity); }
}

export class PaymentGateway {
  charge(amount: number): boolean { return amount > 0; }
}

export class CheckoutService {
  constructor(private orders: OrderRepository, public payments: PaymentGateway) {}

  async checkout(orderId: string): Promise<boolean> {
    const order = await this.orders.findById(orderId);
    if (!order) return false;
    const ok = this.payments.charge(10);
    await this.orders.save(order);
    return ok;
  }
}
