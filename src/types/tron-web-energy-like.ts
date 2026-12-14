/** ==============================================================
 * 🔌 TronWeb energy surface
 * ---------------------------------------------------------------
 * The few TronWeb calls the energy helpers use. A real TronWeb 6 instance fits it.
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import type { TronWebLike } from "./tron-web-like.js";

/** TronWeb, as far as the energy reads and builders need it. */
export interface TronWebEnergyLike {
  readonly transactionBuilder: TronWebLike["transactionBuilder"] & {
    updateSetting(
      contractAddress: string,
      userFeePercentage: number,
      ownerAddress: string,
    ): Promise<unknown>;
    updateEnergyLimit(
      contractAddress: string,
      originEnergyLimit: number,
      ownerAddress: string,
    ): Promise<unknown>;
  };
  readonly trx: {
    getContract(address: string): Promise<{
      origin_address?: string;
      consume_user_resource_percent?: number;
      origin_energy_limit?: number;
    }>;
    getAccountResources(address: string): Promise<{
      EnergyLimit?: number;
      EnergyUsed?: number;
      TotalEnergyLimit?: number;
      TotalEnergyWeight?: number;
    }>;
  };
  readonly address: {
    fromHex(hex: string): string;
  };
}
