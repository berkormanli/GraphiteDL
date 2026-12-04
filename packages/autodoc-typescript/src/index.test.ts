import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { parseGraphite } from '@graphitedl/core';
import { generateClassDiagram, generateGraphite, generateSequenceDiagram, formatType } from './index';

const fixture = join(__dirname, '__fixtures__', 'shop.ts');

describe('formatType', () => {
  it('keeps simple types bare and quotes complex ones', () => {
    expect(formatType('string')).toBe('string');
    expect(formatType('User[]')).toBe('User[]');
    expect(formatType('Map<string, Order>')).toBe('"Map<string, Order>"');
    expect(formatType('string | undefined')).toBe('"string | undefined"');
  });
});

describe('generateClassDiagram', () => {
  const output = generateClassDiagram([fixture]);

  it('produces valid Graphite', () => {
    expect(parseGraphite(output).errors).toEqual([]);
  });

  it('documents classes and interfaces with members', () => {
    const d = parseGraphite(output).diagram;
    const byId = Object.fromEntries(d.elements.filter((e: any) => e.type === 'class-def').map((e: any) => [e.id, e]));
    expect(Object.keys(byId)).toEqual(['Repository', 'Entity', 'Order', 'OrderRepository', 'PaymentGateway', 'CheckoutService']);
    expect(byId.Order.fields.map((f: any) => [f.visibility, f.name, f.type])).toEqual([
      ['+', 'items', 'string[]'], ['-', 'total', 'number'], ['-', 'secret', 'number']
    ]);
    expect(byId.Order.methods[0]).toMatchObject({ name: 'addItem', parameters: 'sku: string, qty: number', type: 'void' });
    expect(byId.Entity.fields[0]).toMatchObject({ visibility: '#', name: 'id' });
    expect(byId.OrderRepository.fields[0].type).toBe('Map<string, Order>');
    expect(byId.Repository.methods.map((m: any) => m.name)).toEqual(['findById', 'save']);
    expect(byId.Repository.stereotype).toBe('interface');
    expect(byId.Entity.stereotype).toBe('abstract');
    expect(byId.Order.stereotype).toBeUndefined();
  });

  it('includes constructor parameter properties', () => {
    const d = parseGraphite(output).diagram;
    const svc = d.elements.find((e: any) => e.id === 'CheckoutService') as any;
    expect(svc.fields.map((f: any) => `${f.visibility}${f.name}`)).toEqual(['-orders', '+payments']);
  });

  it('emits inheritance, implementation and associations', () => {
    expect(output).toContain('Order --|> Entity');
    expect(output).toContain('OrderRepository ..|> Repository');
    expect(output).toContain('CheckoutService --> OrderRepository : "orders"');
    expect(output).toContain('CheckoutService --> PaymentGateway : "payments"');
    expect(output).toContain('OrderRepository --> Order : "store"');
  });

  it('can hide private members', () => {
    const d = parseGraphite(generateClassDiagram([fixture], { includePrivate: false })).diagram;
    const order = d.elements.find((e: any) => e.id === 'Order') as any;
    expect(order.fields.map((f: any) => f.name)).toEqual(['items']);
  });

  it('keeps the generateGraphite alias', () => {
    expect(generateGraphite).toBe(generateClassDiagram);
  });
});

describe('generateSequenceDiagram', () => {
  const output = generateSequenceDiagram([fixture], 'CheckoutService.checkout');

  it('produces a valid sequence diagram', () => {
    const { diagram, errors } = parseGraphite(output);
    expect(errors).toEqual([]);
    expect(diagram.type).toBe('sequence');
  });

  it('follows calls in order with returns', () => {
    const messages = parseGraphite(output).diagram.elements
      .filter((e: any) => e.type === 'edge')
      .map((e: any) => `${e.from}->${e.to}:${e.label}`);
    expect(messages).toEqual([
      'caller->CheckoutService:checkout()',
      'CheckoutService->OrderRepository:findById(…)',
      'OrderRepository->CheckoutService:Promise<Order | undefined>',
      'CheckoutService->PaymentGateway:charge(…)',
      'PaymentGateway->CheckoutService:boolean',
      'CheckoutService->OrderRepository:save(…)',
      // save() calls entity.getId(), declared on the Entity base class
      'OrderRepository->Entity:getId()',
      'Entity->OrderRepository:string'
    ]);
  });

  it('rejects unknown entry points', () => {
    expect(() => generateSequenceDiagram([fixture], 'Nope.run')).toThrow(/not found/);
  });
});
