import { readNetwork } from 'constants/networks'
import { getLogger } from 'lib/logger'
import { NetworkName } from 'models/networkName'
import { NextApiRequest, NextApiResponse } from 'next'
import { createPublicClient, http, isAddress } from 'viem'
import { mainnet, sepolia } from 'viem/chains'
import { normalize } from 'viem/ens'

const logger = getLogger('api/ens/resolve/[address]')

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== 'GET') {
    logger.error(`invalid method - ${req.method}`)
    return res.status(405).end()
  }

  try {
    const addressOrEnsName = req.query.address as string | undefined
    if (!addressOrEnsName) {
      logger.error('address is required')
      return res.status(400).json({ error: 'address is required' })
    }

    const response = await resolveEns(addressOrEnsName)

    if (!response) {
      return res.status(404).json({ error: 'address or ens name not found' })
    }

    // cache for a day
    res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate')
    logger.info(addressOrEnsName, response)

    return res.status(200).json(response)
  } catch (err) {
    logger.error({ error: err })

    return res.status(500).json({ error: 'failed to resolve ens name' })
  }
}

export default handler

const resolveEns = async (addressOrEnsName: string) => {
  const client = createPublicClient({
    chain: readNetwork.name === NetworkName.sepolia ? sepolia : mainnet,
    transport: http(readNetwork.rpcUrl),
  })

  let response

  if (isAddress(addressOrEnsName)) {
    const name = await client.getEnsName({ address: addressOrEnsName })
    response = {
      address: addressOrEnsName,
      name,
    }
  }

  if (addressOrEnsName.endsWith('.eth')) {
    const address = await client.getEnsAddress({
      name: normalize(addressOrEnsName),
    })
    if (!address) response = undefined

    response = {
      address,
      name: addressOrEnsName,
    }
  }

  return response
}
