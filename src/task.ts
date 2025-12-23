import { ERC20Token, environment, log, TokenAmount, BigInt, TransferBuilder, DenominationToken, Transfer, Address, USD } from '@mimicprotocol/lib-ts'

import { ERC20 } from './types/ERC20'
import { inputs } from './types'

export default function main(): void {
  const tokenContract = new ERC20(inputs.token, inputs.chainId)

  const token = ERC20Token.fromAddress(inputs.token, inputs.chainId)
  const thresholdUsd = USD.fromStringDecimal(inputs.thresholdUsd)

  const sourceWallet = environment.getContext().user
  const sourceWalletBalance = tokenContract.balanceOf(sourceWallet).value
  const sourceWalletBalanceInUsdResult = TokenAmount.fromBigInt(token, sourceWalletBalance).toUsd()
  if (sourceWalletBalanceInUsdResult.isError) throw new Error(sourceWalletBalanceInUsdResult.error)
  const sourceWalletBalanceInUsd = sourceWalletBalanceInUsdResult.value
  log.info(`Source wallet balance: ${sourceWalletBalance}`)
  log.info(`Source wallet balance in USD: ${sourceWalletBalanceInUsd}`)

  if (sourceWalletBalanceInUsd.gt(thresholdUsd)) {
    const maxFee = TokenAmount.fromStringDecimal(DenominationToken.USD(), inputs.maxFee)
    TransferBuilder.forChain(inputs.chainId)
      .addTransferFromBigInt(token, sourceWalletBalance, inputs.recipient)
      .addMaxFee(maxFee)
      .build()
      .send()
  }
}
