export interface RequestMetric {
  timestamp: number;
  durationMs: number;
  isError: boolean;
}

class HealthMetrics {
  private metrics: RequestMetric[] = [];
  private readonly RETENTION_PERIOD_MS = 5 * 60 * 1000; // 5 minutos

  /**
   * Registra uma nova requisição
   */
  public recordRequest(durationMs: number, statusCode: number): void {
    const now = Date.now();
    // Só falha do servidor conta como erro. 401, 403 e 404 são respostas normais
    // (sessão vencida, sem permissão, não achou) e deixavam a taxa alta sem motivo.
    const isError = statusCode >= 500;

    this.metrics.push({
      timestamp: now,
      durationMs,
      isError,
    });

    // Cleanup assíncrono para não travar o event loop
    if (this.metrics.length % 100 === 0) {
      setTimeout(() => this.cleanup(now), 0);
    }
  }

  /**
   * Retorna as métricas agregadas dos últimos 5 minutos
   */
  public getMetrics() {
    const now = Date.now();
    this.cleanup(now);

    const count = this.metrics.length;
    
    if (count === 0) {
      return {
        rpm: 0,
        response_time_ms_avg_5m: 0,
        error_rate_percentage: 0,
        requests_last_5m: 0,
        avg_latency_ms: 0,
        error_rate_pct: 0,
      };
    }

    const errors = this.metrics.filter((m) => m.isError).length;
    const totalDuration = this.metrics.reduce((acc, m) => acc + m.durationMs, 0);

    const errorRate = (errors / count) * 100;
    const avgDuration = totalDuration / count;
    const rpm = count / 5; // Total de requests dividido por 5 minutos

    const roundedAvg = Math.round(avgDuration * 100) / 100;
    const roundedErr = Math.round(errorRate * 100) / 100;

    return {
      rpm: Math.round(rpm * 100) / 100,
      response_time_ms_avg_5m: roundedAvg,
      error_rate_percentage: roundedErr,
      requests_last_5m: count,
      avg_latency_ms: roundedAvg,
      error_rate_pct: roundedErr,
    };
  }

  /**
   * Remove métricas mais antigas que o período de retenção
   */
  private cleanup(now: number): void {
    const cutoff = now - this.RETENTION_PERIOD_MS;
    // Assume-se que o array está ordenado por timestamp cronologicamente
    let sliceIndex = 0;
    for (let i = 0; i < this.metrics.length; i++) {
      if (this.metrics[i].timestamp >= cutoff) {
        sliceIndex = i;
        break;
      }
    }
    
    if (sliceIndex > 0) {
      this.metrics = this.metrics.slice(sliceIndex);
    } else if (this.metrics.length > 0 && this.metrics[this.metrics.length - 1].timestamp < cutoff) {
      this.metrics = [];
    }
  }
}

export const healthMetrics = new HealthMetrics();
