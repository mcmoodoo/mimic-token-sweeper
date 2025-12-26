import { ERC20Token, environment, log, TokenAmount, TransferBuilder, DenominationToken, USD } from '@mimicprotocol/lib-ts'

import { ERC20 } from './types/ERC20'
import { inputs } from './types'

export default function main(): void {
  const token = ERC20Token.fromAddress(inputs.token, inputs.chainId)
  const threshold = USD.fromStringDecimal(inputs.thresholdUsd)
  const wallet = environment.getContext().user
  const balance = new ERC20(inputs.token, inputs.chainId).balanceOf(wallet).value

  const balanceUsd = TokenAmount.fromBigInt(token, balance).toUsd()
  if (balanceUsd.isError) throw new Error(balanceUsd.error)

  log.info(`Source wallet balance: ${balance}`)
  log.info(`Source wallet balance in USD: ${balanceUsd.value}`)

  if (balanceUsd.value.gt(threshold)) {
    TransferBuilder.forChain(inputs.chainId)
      .addTransferFromBigInt(token, balance, inputs.recipient)
      .addMaxFee(TokenAmount.fromStringDecimal(DenominationToken.USD(), inputs.maxFee))
      .build()
      .send()
  }
}
