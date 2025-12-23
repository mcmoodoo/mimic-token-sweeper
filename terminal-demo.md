## Initialize a new Mimic project and call it token-sweeper

## Get Mimic CLI tool

`yarn global add @mimicprotocol/cli` will install the CLI tool globally.

`mimic` to show the tool

`mimic init -d token-sweeper`

<!-- Takes 49s; will speed up in post-->

## Move to the directory and show what's been created

`cd token-sweeper`
`ll`

It creates a typical TypeScript project with `package.json` and core domain logic in `src` folder. One additional file is `manifest.yaml`, which includes task descriptive metadata and external parameters that are configurable at runtime.

So, let's change name and description and add a few more parameters to the manifest.

1. name -> 'Token Sweeper'

2. description -> 'Monitor a wallet and transfer funds once a balance threshold is reached'

3. add `thresholdUsd: string`

4. delete `amount`

5. add:

```yaml
abis:
  - ERC20: ./abis/ERC20.json
```

5. to interact with an ERC20 token, we will need the ABIs to generate type-safe interfaces for the task.
<!--Grab it from Mimic's docs-->

`mkdir -p abis`

`wget "https://216358192-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F2K6E4Us9xYRIC0Tt0SIZ%2Fuploads%2FLzvR464ArklTLEA67qfw%2FERC20.json?alt=media&token=163296d8-8fd0-4376-a649-4c7c07f8b321" -O ./abis/ERC20.json`

## Let's quickly generate types

Validate the manifest definitions and generate the code to access the inputs (declared in the manifest.yaml) and the ERC20 methods as defined in the ERC20 abi.

`mimic codegen`

- show `ll src/types`

**ERC20.ts**: Typed interface to interact with ERC-20 contracts on EVM chains. It abstracts ERC-20 interactions into typed, convenient methods while handling EVM ABI encoding/decoding under the hood.

**index.ts**: defines a typed accessor for task input values. It wraps raw input variables with type safety and conversion logic, so the rest of our code can work with strongly typed values without any null checks.

## Now, the final step is to write the Task logic

Tasks are written in AssemblyScript, which is a strict subset of TypeScript with strong static typing that compiles to WebAssembly.

```TypeScript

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
```

## Now that the task template is ready, let's compile the task logic and manifest into deployable artifacts

`mimic compile`

will produce:

`build/task.wasm` - Compiled WebAssembly binary
`build/manifest.json` - Processed manifest configuration

## Get the API Key

- For that, we'll head over to https://protocol.mimic.fi/api-key,
- connect our wallet
- and generate an api key
- For convenience, I keep my API key in a local env var $MIMIC_API_KEY

## Now we can use that API Key to deploy our task template

`mimic deploy --key $MIMIC_API_KEY`

- That will verify the manifeset,
- re-compile the task once again
- upload the artifacts to ipfs and show us the CID. Let's actually verify that through an ipfs gateway ipfs.io/ipfs/CID
- so the task template is now deployed.

## Let's head over to Mimic's web ui to configure and ship the task so that the relayers can start monitoring it

- configure the task
- sign and send

## Now let's Test

- show the wallet
- then send USDC to to that wallet
- watch the wallet and wait for Mimic to transfer
- show the balances and the task executed in the Mimic UI
