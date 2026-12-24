import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useBudgetStore } from '../budgetStore';
import { budgetService } from '../../services/budgetService';

vi.mock('../../services/budgetService');

describe('budgetStore', () => {
  beforeEach(() => {
    useBudgetStore.setState({
      budgets: [],
      currentBudget: null,
      parseResult: null,
      isLoading: false,
      error: null
    });
    vi.clearAllMocks();
  });

  it('generateBudget should call budgetService.parseText and update state', async () => {
    const mockBudget = {
      id: 'b1',
      client_id: 'c1',
      status: 'EM_ELABORACAO',
      validity_days: 15,
      payment_condition: 'A VISTA',
      subtotal: 1000,
      total: 1000,
      created_at: '2026-06-22T00:00:00Z',
      items: []
    };
    
    const mockParseResult = {
      parsed: {},
      calculated: {},
      budget: mockBudget,
      items: [],
      warnings: [],
      ambiguous_fields: []
    };

    (budgetService.parseText as any).mockResolvedValue(mockParseResult);

    const store = useBudgetStore.getState();
    const result = await store.generateBudget('c1', 'orçamento teste');

    expect(result).toBe('b1');
    expect(budgetService.parseText).toHaveBeenCalledWith('c1', 'orçamento teste', undefined, undefined);
    expect(useBudgetStore.getState().currentBudget).toEqual(mockBudget);
    expect(useBudgetStore.getState().parseResult).toEqual(mockParseResult);
    expect(useBudgetStore.getState().isLoading).toBe(false);
  });
});
