import { ApiError } from "../utils/apiError.js"
import { logger } from "../utils/logger.js"

export const queryService = async (Model, queryParams, options = {}) => {
  try {
    const { page = 1, limit = 10, search = "", sort = "createdAt", filters = {} } = queryParams

    const { populate = [], select = "" } = options

    // Build query
    const query = {}

    // Apply filters
    Object.keys(filters).forEach((key) => {
      if (filters[key] !== undefined && filters[key] !== "") {
        if (key === "createdAt" && typeof filters[key] === "object") {
          query[key] = filters[key]
        } else {
          query[key] = filters[key]
        }
      }
    })

    // Apply search
    if (search) {
      query.$text = { $search: search }
    }

    // Calculate pagination
    const skip = (Number.parseInt(page) - 1) * Number.parseInt(limit)

    // Build sort object
    const sortObj = {}
    if (sort.startsWith("-")) {
      sortObj[sort.substring(1)] = -1
    } else {
      sortObj[sort] = 1
    }

    // Execute query
    let mongoQuery = Model.find(query)

    if (select) {
      mongoQuery = mongoQuery.select(select)
    }

    if (populate.length > 0) {
      populate.forEach((pop) => {
        mongoQuery = mongoQuery.populate(pop)
      })
    }

    const [data, total] = await Promise.all([
      mongoQuery.sort(sortObj).skip(skip).limit(Number.parseInt(limit)).exec(),
      Model.countDocuments(query),
    ])

    return {
      data,
      pagination: {
        page: Number.parseInt(page),
        limit: Number.parseInt(limit),
        total,
        pages: Math.ceil(total / Number.parseInt(limit)),
      },
    }
  } catch (error) {
    logger.error(`Query service error: ${error.message}`)
    throw new ApiError(`Query service error: ${error.message}`, 500)
  }
}
