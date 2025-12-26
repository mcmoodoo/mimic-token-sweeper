## Get Mimic CLI tool

`yarn global add @mimicprotocol/cli` will install the CLI tool globally.

`mimic` to show the tool

## Initialize a new Mimic project and call it token-sweeper

initialize a new task

`mimic init -d token-sweeper`

<!-- Takes 49s; will speed up in post-->

## Move to the directory and show what's been created

`cd token-sweeper`
`ll`

It creates a typical TypeScript project with `package.json` and core domain logic in `src` folder. One additional file is `manifest.yaml`, which includes task descriptive metadata and external parameters that are configurable at runtime.

Let's edit our manifest yaml.

We'll just change the name and description and add a few more input parameters to the manifest.

1. name -> 'Token Sweeper'

2. description -> 'Monitor a wallet and transfer funds once a balance threshold is reached'

3. add `thresholdUsd: string`, which denotes the token amount threshold at which a transfer is initiated.

4. delete `amount` since we won't need it.

5. to interact with an ERC20 token, we will need the ABIs to generate type-safe interfaces for the task. So, let's specify where we will keep them.

```yaml
abis:
  - ERC20: ./abis/ERC20.json
```

Next, let's create the folder:

`mkdir -p abis`

And let's actually grab it from Mimic's docs and save it in that folder:

`wget "https://216358192-files.gitbook.io/~/files/v0/b/gitbook-x-prod.appspot.com/o/spaces%2F2K6E4Us9xYRIC0Tt0SIZ%2Fuploads%2FLzvR464ArklTLEA67qfw%2FERC20.json?alt=media&token=163296d8-8fd0-4376-a649-4c7c07f8b321" -O ./abis/ERC20.json`

## Let's quickly generate types

The following command will validate the manifest definitions and generate the code to access the inputs (declared in the manifest.yaml) and the ERC20 methods (defined in the ERC20 abi).

When I run mimic codegen, it validates the manifest and generates typed code for both the task inputs and the ERC-20 contract.

If we look in src/types, there are two files.

`ERC20.ts` is a typed wrapper around an ERC-20 contract, so I can interact with tokens using clean, strongly-typed methods instead of raw ABI calls.

`index.ts` gives me typed access to the task inputs defined in the manifest, so the rest of the code can just use them directly”

## Now, the final step is to write the Task logic

Tasks are written in AssemblyScript, which is a strict subset of TypeScript with strong static typing that compiles directly to WebAssembly.

```TypeScript

import { ERC20Token, environment, log, TokenAmount, TransferBuilder, DenominationToken, USD } from '@mimicprotocol/lib-ts'
// Let's import everything we need from the Mimic Protocol Library.
//
// ERC20Token – we’ll need this wrapper to work with typed amounts and conversions.
// environment – We’ll use it to access the task’s execution context, like the user wallet.
// log – We’ll need this to log messages in the web UI so we can debug or monitor values.
// TokenAmount – This helps us handle token amounts along with metadata like decimals and symbol, and we’ll use it for conversions like toUsd().
// TransferBuilder – We’ll use this to build transfer intents and set a maxFee cap.
// DenominationToken – We’ll need this to get standard denominations, like USD, for our amounts.
// USD – This represents USD amounts, which we’ll use for comparisons and conversions.

// Next let's import the generated ERC20 contract wrapper
import { ERC20 } from './types/ERC20'
//  and the typed inputs that came from mimic codegen
import { inputs } from './types'

// The main function is the entry point for the task
export default function main(): void {
  // The first thing is to instantiate the ERC20 contract handler using the token address and chain ID coming from the inputs
  const tokenContract = new ERC20(inputs.token, inputs.chainId)

  // Next, I create an ERC20Token object from the same address and chain. This gives me a higher-level representation of the token that I can use for things like conversions and formatting.
  const token = ERC20Token.fromAddress(inputs.token, inputs.chainId)

  // I also parse the USD threshold from the inputs and convert it into a typed USD value.
  const thresholdUsd = USD.fromStringDecimal(inputs.thresholdUsd)

  // Then I grab the source wallet from the execution environment. It's the wallet of the user who triggered the task.
  const sourceWallet = environment.getContext().user

  // I read the token balance directly from the ERC20 contract which comes back as a raw BigInt
  const sourceWalletBalance = tokenContract.balanceOf(sourceWallet).value

  // I wrap it in a TokenAmount, convert it to USD,
  const sourceWalletBalanceInUsdResult = TokenAmount.fromBigInt(token, sourceWalletBalance).toUsd()

  //   and handle the error case
  if (sourceWalletBalanceInUsdResult.isError) throw new Error(sourceWalletBalanceInUsdResult.error)

  // Let's get the wallet balance in USD and log both so we can see what's happening at runtime
  const sourceWalletBalanceInUsd = sourceWalletBalanceInUsdResult.value
  log.info(`Source wallet balance: ${sourceWalletBalance}`)
  log.info(`Source wallet balance in USD: ${sourceWalletBalanceInUsd}`)

  // Now, we'll check whether the wallet's USD balance is greater than the configured threshold.
  if (sourceWalletBalanceInUsd.gt(thresholdUsd)) {
    // If it is, we set the maximum fee in USD
    const maxFee = TokenAmount.fromStringDecimal(DenominationToken.USD(), inputs.maxFee)
    // and build the transfer for the full token balance to the recipient address. Add the fee cap, build, and send.
    TransferBuilder.forChain(inputs.chainId)
      .addTransferFromBigInt(token, sourceWalletBalance, inputs.recipient)
      .addMaxFee(maxFee)
      .build()
      .send()
  }
  // And that’s it. The task conditionally moves funds based on the wallet’s USD value, using fully typed inputs and contract interactions.”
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
- then send USDC to that wallet
- watch the wallet and wait for Mimic to transfer
- show the balances and the task executed in the Mimic UI
